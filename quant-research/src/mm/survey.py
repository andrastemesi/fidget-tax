"""Microstructure survey: spread, tick size, depth, and realized spread (maker markout) per contract-day."""
import sys
from pathlib import Path
import numpy as np, pandas as pd
T = Path(__file__).resolve().parents[2] / "data" / "ticks"

def load(path):
    d = dict(np.load(path))
    return d

def survey(path):
    d = load(path)
    qt, bid, ask = d["q_t"], d["bid"], d["ask"]
    mid = (bid + ask) / 2
    spr = ask - bid
    tick = np.min(np.diff(np.unique(np.round(bid[:200000], 10))))  # smallest price increment observed
    dt = np.diff(qt, append=qt[-1])                                 # time-weight per quote state (ms)
    w = dt / dt.sum()
    spread_bps = (spr / mid * 1e4)
    # trades: maker markout. aggressive buy at px -> maker sold at px; maker pnl/unit = px - mid(t+h)
    tt, px, qty, side = d["t_t"], d["t_px"], d["t_qty"], d["t_side"]
    notional = px * qty
    i0 = np.searchsorted(qt, tt, side="right") - 1
    ok = i0 >= 0
    out = dict(contract=path.stem, tick_bps=tick / np.median(mid) * 1e4,
               spread_bps_tw=(spread_bps * w).sum(), frac_1tick=(w * (spr < 1.5 * tick)).sum(),
               top_depth_usd=np.median((d["bq"] + d["aq"]) / 2 * mid), quotes_per_s=len(qt) / 86400,
               vol_musd=notional.sum() / 1e6, trades_per_min=len(tt) / 1440)
    for h_ms in (1000, 10000, 60000):
        j = np.clip(np.searchsorted(qt, tt + h_ms, side="right") - 1, 0, len(qt) - 1)
        rs = side * (px - mid[j]) / px * 1e4     # realized spread to the passive side, bps
        out[f"rspread_{h_ms // 1000}s_bps"] = np.average(rs[ok], weights=notional[ok])
    hs = side * (px - mid[i0]) / px * 1e4        # effective half-spread at trade time
    out["eff_halfspread_bps"] = np.average(hs[ok], weights=notional[ok])
    return out

if __name__ == "__main__":
    files = sorted(T.glob(sys.argv[1] if len(sys.argv) > 1 else "*.npz"))
    df = pd.DataFrame([survey(p) for p in files]).set_index("contract")
    pd.set_option("display.width", 250)
    print(df.round(3).sort_values("tick_bps", ascending=False).to_string())
