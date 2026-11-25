"""Lead-lag between venues using LOCAL receive time (what a strategy running here would see).
Grid = 100ms. Reports corr(ret_venueA[t], ret_perp[t+k]) and a tradable stat: perp move over next 1s after a
spot move > threshold in the last 300ms."""
import numpy as np, pandas as pd
from pathlib import Path
P = Path(__file__).resolve().parents[2] / "data" / "ticks_live"
G = 100

def grid_mid(r, bid, ask, t0, t1):
    g = np.arange(t0, t1, G)
    i = np.searchsorted(r, g, side="right") - 1
    m = np.where(i >= 0, (bid[np.clip(i, 0, None)] + ask[np.clip(i, 0, None)]) / 2, np.nan)
    return np.log(m)

rows = []
for f in sorted(P.glob("*USDT_live.npz")):
    coin = f.stem.replace("USDT_live", "")
    d = np.load(f); r, bid, ask = d["q_r"], d["bid"], d["ask"]
    o = np.argsort(r, kind="stable"); r, bid, ask = r[o], bid[o], ask[o]
    for venue in ("coinbase", "kraken"):
        g = P / f"{venue}_{coin}.npz"
        if not g.exists(): continue
        s = np.load(g)
        t0, t1 = max(r[0], s["r"][0]) + 1000, min(r[-1], s["r"][-1])
        if t1 - t0 < 15 * 60000: continue
        pm, sm = grid_mid(r, bid, ask, t0, t1), grid_mid(s["r"], s["bid"], s["ask"], t0, t1)
        out = dict(coin=coin, venue=venue, minutes=round((t1 - t0) / 60000))
        for k in (-5, -3, -1, 1, 3, 5, 10):   # k>0: spot leads perp by k*100ms
            a = np.diff(sm)[: len(sm) - 1 - abs(k)] if k > 0 else np.diff(sm)[abs(k):]
            b = np.diff(pm)[k:] if k > 0 else np.diff(pm)[: len(pm) - 1 - abs(k)]
            ok = np.isfinite(a) & np.isfinite(b) & ((a != 0) | (b != 0))
            out[f"c{k:+d}"] = np.corrcoef(a[ok], b[ok])[0, 1] if ok.sum() > 100 else np.nan
        # tradable: spot moved > 3bps in last 300ms -> perp fwd 1s move in same direction (bps)
        ds = (sm[3:] - sm[:-3]) * 1e4; fp = (pm[13:] - pm[3:-10]) * 1e4
        n = min(len(ds), len(fp)); ds, fp = ds[:n], fp[:n]
        big = np.abs(ds) > 3
        out["n_sig"] = int(big.sum()); out["perp_follow_bps"] = np.nanmean(np.sign(ds[big]) * fp[big]) if big.sum() else np.nan
        rows.append(out)
df = pd.DataFrame(rows)
pd.set_option("display.width", 220)
print(df.round(3).to_string(index=False))
