"""MM with real L1+flow predictor gating quotes. Fit on IS days, threshold chosen on IS, then OOS days."""
import numpy as np, pandas as pd
from sim2 import simulate2, load_events, T
from predictor import fit_eval, features
from sweep import IS_DAYS, OOS_DAYS
rows = []
for coin in ["ALGOUSDT", "ADAUSDT", "ONEUSDT", "TRXUSDT"]:
    _, beta, _ = fit_eval(coin, H=5000)
    for day in IS_DAYS + OOS_DAYS:
        p = T / f"{coin}_{day}.npz"; ev = load_events(p)
        X, y, _ = features(p, 5000)
        pred = np.c_[np.ones(len(X)), X.values] @ beta
        sd = pred.std()
        for thr_sd in (1e9, 0.0, 0.5, 1.0, 2.0):
            for depth in (0, 2):
                for lat in (5, 50):
                    r = simulate2(ev, depth=depth, alpha=0.5, max_pos=3, lat=lat, sig=pred, sig_thr=thr_sd * sd)
                    rows.append(dict(coin=coin, day=day, part="IS" if day in IS_DAYS else "OOS", thr_sd=thr_sd, depth=depth,
                                     lat=lat, gross=r["gross"], vol=r["vol"], n=r["n_fills"]))
df = pd.DataFrame(rows); df.to_csv("../../results/mm_pred_runs.csv", index=False)
for f in (2.0, 1.0, 0.0, -0.5): df[f"net@{f}"] = df.gross - df.vol * f * 1e-4
g = df.groupby(["part", "coin", "lat", "depth", "thr_sd"]).agg(gross=("gross", "sum"), vol=("vol", "sum"), n=("n", "sum"),
     net2=("net@2.0", "sum"), net1=("net@1.0", "sum"), net0=("net@0.0", "sum")).reset_index()
g["gross_bps"] = g.gross / g.vol * 1e4
pd.set_option("display.width", 250)
best = g[g.part == "IS"].sort_values("net2", ascending=False).groupby("coin").head(2)
print("=== best IS configs per coin by net@2bps ===")
print(best.round(2).to_string(index=False))
key = ["coin", "lat", "depth", "thr_sd"]
print("\n=== same configs on OOS days (29-30) ===")
print(g[g.part == "OOS"].merge(best[key], on=key).round(2).to_string(index=False))
print("\n=== pooled over coins, gross bps by gate (lat 50, depth 0) ===")
x = g[(g.lat == 50) & (g.depth == 0)].groupby(["part", "thr_sd"]).agg(gross=("gross", "sum"), vol=("vol", "sum"), net2=("net2", "sum"), net0=("net0", "sum"))
x["gross_bps"] = x.gross / x.vol * 1e4
print(x.round(2).to_string())
