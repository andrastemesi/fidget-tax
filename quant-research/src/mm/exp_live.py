"""Live-data MM backtest (Nov 2026 recording) on the LOCAL-RECEIVE clock: the strategy sees Binance quotes/trades and
Coinbase prices when they arrived at this server; `lat` = extra order-entry latency to the exchange.
Gate: cross-venue signal = Coinbase mid move over last 300ms (bps), mapped to each Binance quote by receive time.
First half of the recording = IS (pick threshold), second half = OOS."""
import numpy as np, pandas as pd
from pathlib import Path
from sim2 import simulate2

P = Path(__file__).resolve().parents[2] / "data" / "ticks_live"

def load_live(coin):
    d = np.load(P / f"{coin}USDT_live.npz")
    if len(d["t_t"]) == 0: return None, None
    q_r, t_r = d["q_r"], d["t_r"]
    oq = np.argsort(q_r, kind="stable"); ot = np.argsort(t_r, kind="stable")
    bid, bq, ask, aq = d["bid"][oq], d["bq"][oq], d["ask"][oq], d["aq"][oq]
    tpx, tq, ts = d["t_px"][ot], d["t_qty"][ot], d["t_side"][ot]
    qr, tr = q_r[oq], t_r[ot]
    t0 = max(qr[0], tr[0]); qk, tk = qr >= t0, tr >= t0        # only window where both streams exist
    qr, bid, bq, ask, aq = qr[qk], bid[qk], bq[qk], ask[qk], aq[qk]; tr, tpx, tq, ts = tr[tk], tpx[tk], tq[tk], ts[tk]
    t = np.concatenate([tr, qr]); typ = np.concatenate([np.zeros(len(tr), np.int8), np.ones(len(qr), np.int8)])
    idx = np.concatenate([np.arange(len(tr)), np.arange(len(qr))]); o = np.lexsort((typ, t))
    ev = dict(t=t[o].astype(np.int64), typ=typ[o], idx=idx[o].astype(np.int64), bid=bid, bq=bq, ask=ask, aq=aq,
              tpx=tpx, tq=tq, tside=ts.astype(np.int8))
    # cross-venue signal per Binance quote: Coinbase mid change over last 300ms as of that receive time
    cb = np.load(P / f"coinbase_{coin}.npz"); cr = cb["r"]; cm = np.log((cb["bid"] + cb["ask"]) / 2)
    def at(ts_):
        j = np.searchsorted(cr, ts_, side="right") - 1; return np.where(j >= 0, cm[np.clip(j, 0, None)], np.nan)
    sig = np.nan_to_num((at(qr) - at(qr - 300)) * 1e4)
    return ev, sig

if __name__ == "__main__":
    rows = []
    for coin in ["BTC", "ETH", "SOL", "XRP", "DOGE", "ADA", "LINK", "AVAX", "SUI", "HBAR", "XLM", "ALGO", "ARB", "OP", "ATOM", "FIL"]:
        ev, sig = load_live(coin)
        if ev is None: continue
        t0, t1 = ev["t"][0], ev["t"][-1]; mid_t = t0 + (t1 - t0) // 2
        for part, (a, b) in [("IS", (t0, mid_t)), ("OOS", (mid_t, t1 + 1))]:
            for gate in (1e9, 3.0, 1.5, 0.75):
                for lat in (20, 100):
                    r = simulate2(ev, notional=1000, depth=0, alpha=1, max_pos=3, lat=lat, sig=sig, sig_thr=gate, t_start=a, t_end=b)
                    rows.append(dict(coin=coin, part=part, gate=gate, lat=lat, hours=(b - a) / 3.6e6, gross=r["gross"], vol=r["vol"], n=r["n_fills"]))
    df = pd.DataFrame(rows); df.to_csv("../../results/mm_live_runs.csv", index=False)
    for f in (2.0, 0.0): df[f"net@{f}"] = df.gross - df.vol * f * 1e-4
    g = df.groupby(["part", "lat", "gate"]).agg(gross=("gross", "sum"), vol=("vol", "sum"), n=("n", "sum"),
                                                 net2=("net@2.0", "sum"), net0=("net@0.0", "sum"), hours=("hours", "first"))
    g["gross_bps"] = g.gross / g.vol * 1e4
    pd.set_option("display.width", 200)
    print("pooled over coins (gate = max adverse Coinbase 300ms move in bps before pulling quote; 1e9 = no gate)")
    print(g.round(2).to_string())
    c = df[(df.lat == 100)].groupby(["coin", "part", "gate"]).apply(lambda x: x.gross.sum() / max(x.vol.sum(), 1) * 1e4).unstack([1, 2])
    print("\nper-coin gross bps, lat=100:"); print(c.round(2).to_string())
