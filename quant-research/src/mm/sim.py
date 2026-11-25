"""Event-driven L1 market-making simulator with queue position, latency, fees, and selective-quoting filters.

Strategy (parametrized): post-only orders at best bid / best ask, size = `notional` USD.
  * imbalance filter: bid only if I >= imb_thr, ask only if I <= -imb_thr, where I=(bq-aq)/(bq+aq)  (imb_thr=-1 => always)
  * flow filter: bid only if flow >= -flow_thr, ask only if flow <= flow_thr, flow = EWMA signed aggressor notional /
    EWMA |notional| in [-1,1]   (flow_thr=1 => off)
  * inventory cap: no quote on the side that would push |inv| past max_pos orders; optional skew (only quote reducing side
    when |inv| >= skew_at orders)
Fill model: back of queue on activation; queue ahead shrinks by trades at our price and by displayed-size drops below
our queue estimate (cancels assumed behind us); trade-through => full fill.
"""
import numpy as np
from numba import njit
from pathlib import Path

T = Path(__file__).resolve().parents[2] / "data" / "ticks"
INF = np.int64(2**62)

def load_events(path):
    d = dict(np.load(path))
    nq, nt = len(d["q_t"]), len(d["t_t"])
    t = np.concatenate([d["t_t"], d["q_t"]])
    typ = np.concatenate([np.zeros(nt, np.int8), np.ones(nq, np.int8)])  # trades before quotes at same ms
    idx = np.concatenate([np.arange(nt), np.arange(nq)])
    o = np.lexsort((typ, t))
    return dict(t=t[o].astype(np.int64), typ=typ[o], idx=idx[o].astype(np.int64),
                bid=d["bid"], bq=d["bq"], ask=d["ask"], aq=d["aq"],
                tpx=d["t_px"], tq=d["t_qty"], tside=d["t_side"].astype(np.int8))

@njit(cache=True)
def run(t, typ, idx, bid, bq, ask, aq, tpx, tq, tside,
        notional, lat, fee_bps, imb_thr, flow_thr, flow_hl_ms, max_pos, skew_at, t_start, t_end):
    n = len(t)
    # order state per side: 0=bid, 1=ask
    live_px = np.full(2, np.nan); live_q = np.zeros(2); live_rem = np.zeros(2); live_cancel = np.full(2, INF)
    pend_px = np.full(2, np.nan); pend_at = np.full(2, INF)
    inv = 0.0; cash = 0.0; fees = 0.0; vol = 0.0
    fl_s = 0.0; fl_a = 1e-9; last_t = t[0]
    cb = np.nan; cbq = 0.0; ca = np.nan; caq = 0.0
    maxf = 200000
    f_t = np.zeros(maxf, np.int64); f_side = np.zeros(maxf, np.int8); f_px = np.zeros(maxf); f_q = np.zeros(maxf); nf = 0
    f_q0 = np.zeros(maxf); f_lvl0 = np.zeros(maxf); f_wait = np.zeros(maxf, np.int64); f_opp = np.zeros(maxf)
    join_q = np.zeros(2); join_t = np.zeros(2, np.int64); join_lvl = np.zeros(2)
    size_coins = 0.0
    for k in range(n):
        tk = t[k]
        # --- flow decay
        dt = tk - last_t
        if dt > 0:
            dec = 0.5 ** (dt / flow_hl_ms); fl_s *= dec; fl_a *= dec; last_t = tk
        # --- process cancels / activations due
        for s in range(2):
            if live_cancel[s] <= tk:
                live_px[s] = np.nan; live_cancel[s] = INF
            if pend_at[s] <= tk and np.isnan(live_px[s]) and not np.isnan(cb):
                p = pend_px[s]; pend_at[s] = INF; pend_px[s] = np.nan
                if s == 0:
                    if p >= ca or p < cb: continue          # post-only reject / no longer best
                    live_q[s] = cbq if p == cb else 0.0
                else:
                    if p <= cb or p > ca: continue
                    live_q[s] = caq if p == ca else 0.0
                live_px[s] = p; live_rem[s] = size_coins; live_cancel[s] = INF
                join_q[s] = live_q[s]; join_t[s] = tk; join_lvl[s] = cbq if s == 0 else caq
        if typ[k] == 0:
            j = idx[k]; px = tpx[j]; q = tq[j]; sd = tside[j]
            fl_s += sd * px * q; fl_a += px * q
            if tk < t_start or tk >= t_end: continue
            s = 0 if sd == -1 else 1            # aggressive sell hits bids (side 0); buy lifts asks (side 1)
            lp = live_px[s]
            if np.isnan(lp): continue
            through = (px < lp) if s == 0 else (px > lp)
            fill = 0.0
            if through:
                fill = live_rem[s]
            elif px == lp:
                live_q[s] -= q
                if live_q[s] < 0:
                    fill = min(live_rem[s], -live_q[s]); live_q[s] = 0.0
            if fill > 0:
                if s == 0: inv += fill; cash -= fill * lp
                else: inv -= fill; cash += fill * lp
                fees += fill * lp * fee_bps * 1e-4; vol += fill * lp
                if nf < maxf:
                    f_t[nf] = tk; f_side[nf] = 1 if s == 0 else -1; f_px[nf] = lp; f_q[nf] = fill
                    f_q0[nf] = join_q[s] / size_coins; f_wait[nf] = tk - join_t[s]; f_opp[nf] = (caq if s == 0 else cbq) / size_coins; nf += 1
                live_rem[s] -= fill
                if live_rem[s] <= 1e-12:
                    live_px[s] = np.nan; live_cancel[s] = INF
        else:
            j = idx[k]; cb = bid[j]; cbq = bq[j]; ca = ask[j]; caq = aq[j]
            mid = 0.5 * (cb + ca)
            if size_coins == 0.0: size_coins = notional / mid
            # queue maintenance
            if not np.isnan(live_px[0]):
                if cb == live_px[0]: live_q[0] = min(live_q[0], cbq)
                elif cb < live_px[0]: live_q[0] = 0.0
            if not np.isnan(live_px[1]):
                if ca == live_px[1]: live_q[1] = min(live_q[1], caq)
                elif ca > live_px[1]: live_q[1] = 0.0
            if tk < t_start or tk >= t_end:
                continue
            # --- strategy decision
            I = (cbq - caq) / (cbq + caq)
            flow = fl_s / fl_a
            pos_orders = inv / size_coins
            want = np.full(2, np.nan)
            if I >= imb_thr and flow >= -flow_thr and pos_orders < max_pos and not (pos_orders <= -skew_at):
                want[0] = cb
            if I <= -imb_thr and flow <= flow_thr and pos_orders > -max_pos and not (pos_orders >= skew_at):
                want[1] = ca
            # inventory skew: when long beyond skew_at, always offer at best to unload (ignore filters)
            if pos_orders >= skew_at: want[1] = ca
            if pos_orders <= -skew_at: want[0] = cb
            for s in range(2):
                cur = live_px[s] if live_cancel[s] == INF else np.nan
                if np.isnan(cur): cur = pend_px[s]
                w = want[s]
                same = (np.isnan(w) and np.isnan(cur)) or (w == cur)
                if same: continue
                if not np.isnan(live_px[s]) and live_cancel[s] == INF:
                    live_cancel[s] = tk + lat
                pend_px[s] = w
                pend_at[s] = tk + lat if not np.isnan(w) else INF
    # final mark
    k = n - 1
    mid = 0.5 * (cb + ca)
    pnl = cash + inv * mid - fees
    return pnl, fees, vol, inv * mid, f_t[:nf], f_side[:nf], f_px[:nf], f_q[:nf], f_q0[:nf], f_wait[:nf], f_opp[:nf]

def simulate(ev, notional=1000.0, lat=50, fee_bps=2.0, imb_thr=-1.0, flow_thr=1.0, flow_hl_ms=2000.0,
             max_pos=5.0, skew_at=1e9, t_start=None, t_end=None):
    t0 = ev["t"][0] if t_start is None else t_start
    t1 = ev["t"][-1] + 1 if t_end is None else t_end
    r = run(ev["t"], ev["typ"], ev["idx"], ev["bid"], ev["bq"], ev["ask"], ev["aq"], ev["tpx"], ev["tq"], ev["tside"],
            float(notional), np.int64(lat), float(fee_bps), float(imb_thr), float(flow_thr), float(flow_hl_ms),
            float(max_pos), float(skew_at), np.int64(t0), np.int64(t1))
    pnl, fees, vol, end_inv_usd, ft, fs, fp, fq, fq0, fw, fo = r
    return dict(pnl=pnl, fees=fees, gross=pnl + fees, vol=vol, n_fills=len(ft), end_inv_usd=end_inv_usd,
                bps_on_vol=(pnl / vol * 1e4) if vol > 0 else np.nan,
                gross_bps=((pnl + fees) / vol * 1e4) if vol > 0 else np.nan,
                fills=dict(t=ft, side=fs, px=fp, q=fq, q0=fq0, wait=fw, opp=fo))

def markouts(ev_path, fills, hs=(1000, 10000, 60000)):
    d = np.load(ev_path); qt = d["q_t"]; mid = (d["bid"] + d["ask"]) / 2
    out = {}
    for h in hs:
        j = np.clip(np.searchsorted(qt, fills["t"] + h, side="right") - 1, 0, len(qt) - 1)
        out[h] = np.average(fills["side"] * (mid[j] - fills["px"]) / fills["px"] * 1e4, weights=fills["px"] * fills["q"]) if len(fills["t"]) else np.nan
    return out
