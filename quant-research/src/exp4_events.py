"""Experiment 4: Is IVP alpha just one crash? Day-level PnL concentration, ex-event performance,
and IC conditional on market stress. IS only."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)
px, fund = P["perp"], P["funding"]
isx = lambda d: d[d.index < IS_END]
sig = ivp.ewm(halflife=24, min_periods=24).mean() - ivp.rolling(720, min_periods=240).mean()

bt = isx(backtest(sig, px, hold=24, cost_bps=10, funding=fund))
daily = bt.net.resample("D").sum()
print("top 10 days (net):"); print(daily.sort_values(ascending=False).head(10).round(4).to_string())
print("bottom 5 days:"); print(daily.sort_values().head(5).round(4).to_string())
tot = daily.sum()
for k in (1, 5, 10):
    print(f"share of total IS PnL from best {k} days: {daily.nlargest(k).sum() / tot:.0%}")
print(f"total IS net PnL (sum of returns) = {tot:.3f}; Sharpe all = {daily.mean() / daily.std() * np.sqrt(365):.2f}")
for ex in [("2025-10-09", "2025-10-20")]:
    d = daily[(daily.index < ex[0]) | (daily.index > ex[1])]
    print(f"Sharpe excluding {ex}: {d.mean() / d.std() * np.sqrt(365):.2f}; excl. best 10 days: "
          f"{daily.drop(daily.nlargest(10).index).pipe(lambda x: x.mean() / x.std() * np.sqrt(365)):.2f}")

# IC conditional on market stress: cross-sectional dispersion of the premium itself and BTC realized vol
mkt = np.log(px["BTC"]).diff()
rv = mkt.rolling(24).std() * np.sqrt(24 * 365)
disp = ivp.abs().median(axis=1).rolling(24).mean()
ic = rank_ic(sig, fwd_ret(px, 24))
ic = isx(ic)
for nm, cond in [("BTC rv (24h)", rv), ("premium dispersion", disp)]:
    b = pd.qcut(cond.reindex(ic.index), 4, labels=["Q1 low", "Q2", "Q3", "Q4 high"])
    g = ic.groupby(b, observed=True)
    print(f"\nIC@24h by {nm} quartile:", g.mean().round(4).to_dict(), " n:", g.size().to_dict())
