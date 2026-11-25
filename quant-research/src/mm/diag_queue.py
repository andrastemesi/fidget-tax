"""Fill-level diagnostics: markout vs queue-ahead-at-join, wait time, and opposite-side size. IS days."""
import numpy as np, pandas as pd
from sim import *
from sweep import IS_DAYS
rows = []
for coin in ["ALGOUSDT", "ONEUSDT", "ADAUSDT", "TRXUSDT", "ATOMUSDT", "FILUSDT"]:
    for day in IS_DAYS:
        p = T / f"{coin}_{day}.npz"; ev = load_events(p)
        r = simulate(ev, fee_bps=0.0); f = r["fills"]
        d = np.load(p); qt = d["q_t"]; mid = (d["bid"] + d["ask"]) / 2
        j0 = np.clip(np.searchsorted(qt, f["t"], side="right") - 1, 0, len(qt) - 1)
        df = pd.DataFrame(dict(coin=coin, q0=f["q0"], wait_s=f["wait"] / 1000, opp=f["opp"], usd=f["px"] * f["q"]))
        for h in (1000, 10000, 60000):
            j = np.clip(np.searchsorted(qt, f["t"] + h, side="right") - 1, 0, len(qt) - 1)
            df[f"mo{h//1000}s"] = f["side"] * (mid[j] - f["px"]) / f["px"] * 1e4
        df["tick_bps"] = (d["ask"] - d["bid"]).min() / np.median(mid) * 1e4
        rows.append(df)
df = pd.concat(rows)
wavg = lambda x, c: np.average(x[c], weights=x.usd)
pd.set_option("display.width", 200)
for col, bins in [("q0", [-0.1, 0.5, 2, 5, 20, 100, 1e9]), ("wait_s", [-1, 0.5, 2, 10, 60, 600, 1e9]), ("opp", [-1, 2, 5, 20, 100, 1e9])]:
    b = pd.cut(df[col], bins)
    t = df.groupby(["coin", b], observed=True).apply(lambda x: pd.Series(dict(n=len(x), mo1=wavg(x, "mo1s"), mo10=wavg(x, "mo10s"), mo60=wavg(x, "mo60s"))))
    print(f"\n=== markout (bps, maker side, pre-fee) by {col} at join/fill ===")
    print(t.round(2).unstack(0)["mo10"].to_string())
    print("fill counts:"); print(t.n.unstack(0).fillna(0).astype(int).to_string())
