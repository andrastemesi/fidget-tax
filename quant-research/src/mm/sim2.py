"""Multi-level 'sticky' market-making simulator (queue-priority strategy for large-tick contracts).

Each side keeps resting post-only orders at best and up to `depth` ticks behind it (one order per level, `notional` USD).
Orders are NOT cancelled when the market moves away (they keep queue priority) unless they drift more than `depth`
ticks behind best, or inventory limits require it.

Queue model:
  * order placed AT best: queue ahead = displayed size (back of queue)
  * order placed BEHIND best: queue ahead unknown (L1 data). When that level first becomes best with displayed size S,
    queue ahead = alpha * S   (alpha=1 => we were last; alpha=0 => we were first). Sensitivity is the point.
  * afterwards: queue ahead shrinks with trades at our price and with displayed-size drops (cancels behind us).
  * trade through our price => full fill.
Optional filters on the best-level order only: imbalance (bid only if I >= imb_thr ...).
"""
import numpy as np
from numba import njit
from sim import load_events, T

INF = np.int64(2**62)

@njit(cache=True)
def run2(t, typ, idx, bid, bq, ask, aq, tpx, tq, tside, tick,
         notional, lat, fee_bps, depth, alpha, max_pos, imb_thr, t_start, t_end, sig, sig_thr):
    M = depth + 3
    # slots [side, m]
    px = np.full((2, M), np.nan); qa = np.zeros((2, M)); rem = np.zeros((2, M))
    act = np.full((2, M), INF); cxl = np.full((2, M), INF); seen = np.zeros((2, M), np.bool_)
    inv = 0.0; cash = 0.0; fees = 0.0; vol = 0.0; nfill = 0
    cb = np.nan; cbq = 0.0; ca = np.nan; caq = 0.0; size = 0.0
    maxf = 400000
    f_t = np.zeros(maxf, np.int64); f_side = np.zeros(maxf, np.int8); f_px = np.zeros(maxf); f_q = np.zeros(maxf)
    inv_path_max = 0.0
    for k in range(len(t)):
        tk = t[k]
        # activations & cancels
        for s in range(2):
            for m in range(M):
                if np.isnan(px[s, m]): continue
                if cxl[s, m] <= tk:
                    px[s, m] = np.nan; cxl[s, m] = INF; act[s, m] = INF; continue
                if act[s, m] <= tk and act[s, m] != -1:
                    p = px[s, m]
                    if (s == 0 and p >= ca) or (s == 1 and p <= cb):   # would cross: post-only reject
                        px[s, m] = np.nan; act[s, m] = INF; continue
                    best = cb if s == 0 else ca; bsz = cbq if s == 0 else caq
                    if p == best: qa[s, m] = bsz; seen[s, m] = True
                    elif (s == 0 and p > cb) or (s == 1 and p < ca): qa[s, m] = 0.0; seen[s, m] = True
                    else: qa[s, m] = 0.0; seen[s, m] = False
                    act[s, m] = -1                                    # -1 = live
        if typ[k] == 0:
            if tk < t_start or tk >= t_end: continue
            j = idx[k]; p = tpx[j]; q = tq[j]; sd = tside[j]
            s = 0 if sd == -1 else 1
            for m in range(M):
                lp = px[s, m]
                if np.isnan(lp) or act[s, m] != -1: continue
                fill = 0.0
                if (s == 0 and p < lp) or (s == 1 and p > lp):
                    fill = rem[s, m]
                elif p == lp:
                    qa[s, m] -= q
                    if qa[s, m] < 0: fill = min(rem[s, m], -qa[s, m]); qa[s, m] = 0.0
                if fill > 0:
                    if s == 0: inv += fill; cash -= fill * lp
                    else: inv -= fill; cash += fill * lp
                    fees += fill * lp * fee_bps * 1e-4; vol += fill * lp
                    if nfill < maxf:
                        f_t[nfill] = tk; f_side[nfill] = 1 if s == 0 else -1; f_px[nfill] = lp; f_q[nfill] = fill
                    nfill += 1
                    rem[s, m] -= fill
                    if rem[s, m] <= 1e-12: px[s, m] = np.nan; act[s, m] = INF; cxl[s, m] = INF
            if abs(inv * p) > inv_path_max: inv_path_max = abs(inv * p)
        else:
            j = idx[k]; cb = bid[j]; cbq = bq[j]; ca = ask[j]; caq = aq[j]
            if size == 0.0: size = notional / (0.5 * (cb + ca))
            # queue maintenance
            for m in range(M):
                for s in range(2):
                    lp = px[s, m]
                    if np.isnan(lp) or act[s, m] != -1: continue
                    best = cb if s == 0 else ca; bsz = cbq if s == 0 else caq
                    if lp == best:
                        if not seen[s, m]: qa[s, m] = alpha * bsz; seen[s, m] = True
                        else: qa[s, m] = min(qa[s, m], bsz)
                    elif (s == 0 and lp > cb) or (s == 1 and lp < ca):
                        qa[s, m] = 0.0; seen[s, m] = True
            if tk < t_start or tk >= t_end: continue
            # --- policy
            I = (cbq - caq) / (cbq + caq)
            sv = sig[j]
            po = inv / size
            for s in range(2):
                best = cb if s == 0 else ca
                sgn = -1.0 if s == 0 else 1.0          # direction "behind best"
                allow_side = (po < max_pos) if s == 0 else (po > -max_pos)
                reduce_side = (po < 0) if s == 0 else (po > 0)
                # desired levels
                for lvl in range(depth + 1):
                    target = best + sgn * lvl * tick
                    target = np.round(target / tick) * tick
                    want = allow_side or reduce_side
                    if (s == 0 and sv < -sig_thr) or (s == 1 and sv > sig_thr): want = False
                    if lvl == 0 and not reduce_side:
                        if s == 0 and I < imb_thr: want = False
                        if s == 1 and I > -imb_thr: want = False
                    # existing order at this price?
                    found = -1
                    for m in range(M):
                        if not np.isnan(px[s, m]) and abs(px[s, m] - target) < 0.5 * tick: found = m; break
                    if want and found == -1:
                        for m in range(M):
                            if np.isnan(px[s, m]):
                                px[s, m] = target; rem[s, m] = size; act[s, m] = tk + lat; cxl[s, m] = INF; break
                    elif (not want) and found != -1 and cxl[s, found] == INF:
                        cxl[s, found] = tk + lat
                # cancel orders too far behind (or on the wrong side of inventory)
                for m in range(M):
                    lp = px[s, m]
                    if np.isnan(lp) or cxl[s, m] != INF: continue
                    dist = (best - lp) / tick if s == 0 else (lp - best) / tick
                    if dist > depth + 0.5 or dist < -0.5 or (not allow_side and not reduce_side):
                        cxl[s, m] = tk + lat
    mid = 0.5 * (cb + ca)
    n = min(nfill, maxf)
    return cash + inv * mid - fees, fees, vol, inv * mid, inv_path_max, f_t[:n], f_side[:n], f_px[:n], f_q[:n]

def tick_of(ev):
    sp = ev["ask"] - ev["bid"]; sp = sp[sp > 0]
    return float(np.round(np.min(sp), 10))

def simulate2(ev, notional=1000.0, lat=50, fee_bps=0.0, depth=2, alpha=0.5, max_pos=5.0, imb_thr=-1.0, t_start=None, t_end=None,
              sig=None, sig_thr=1e9):
    t0 = ev["t"][0] if t_start is None else t_start
    t1 = ev["t"][-1] + 1 if t_end is None else t_end
    r = run2(ev["t"], ev["typ"], ev["idx"], ev["bid"], ev["bq"], ev["ask"], ev["aq"], ev["tpx"], ev["tq"], ev["tside"],
             tick_of(ev), float(notional), np.int64(lat), float(fee_bps), int(depth), float(alpha), float(max_pos),
             float(imb_thr), np.int64(t0), np.int64(t1),
             np.zeros(len(ev["bid"])) if sig is None else sig.astype(np.float64), float(sig_thr))
    pnl, fees, vol, endinv, invmax, ft, fs, fp, fq = r
    return dict(pnl=pnl, fees=fees, gross=pnl + fees, vol=vol, n_fills=len(ft), end_inv_usd=endinv, max_inv_usd=invmax,
                gross_bps=(pnl + fees) / vol * 1e4 if vol > 0 else np.nan, fills=dict(t=ft, side=fs, px=fp, q=fq))

def oracle_signal(ev, horizon_ms=1000, noise_ratio=0.0, seed=0, q_t=None):
    """future mid change (bps) over horizon, per quote; optionally degraded with gaussian noise.
    noise_ratio = noise std / signal std  => corr(sig, truth) = 1/sqrt(1+noise_ratio^2)."""
    d_t = q_t
    mid = (ev["bid"] + ev["ask"]) / 2
    j = np.clip(np.searchsorted(d_t, d_t + horizon_ms, side="right") - 1, 0, len(d_t) - 1)
    x = (mid[j] / mid - 1) * 1e4
    if noise_ratio > 0:
        x = x + np.random.default_rng(seed).normal(0, x.std() * noise_ratio, len(x))
    return x
