"""Experiment 3: robustness of slow IVP (IS only). Static tilt vs dynamic, coin attribution,
rebalance-phase sensitivity, sub-periods, funding contribution."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)
px, fund = P["perp"], P["funding"]
isx = lambda d: d[d.index < IS_END]

base = ivp.ewm(halflife=24, min_periods=24).mean()
static = ivp.rolling(24 * 30, min_periods=24 * 10).mean()           # coin's 30d average premium
dynamic = base - static                                               # deviation from its own norm
variants = {"ema24": base, "static30d": static, "dynamic(ema24-static)": dynamic,
            "ema168": ivp.ewm(halflife=168, min_periods=168).mean()}

def phase_sharpes(sig, hold):
    """Sharpe across different rebalance phases (start hour offsets) -> luck check."""
    out = []
    for ph in range(0, hold, max(1, hold // 6)):
        bt = backtest(sig.shift(ph), px, hold=hold, cost_bps=10, funding=fund)
        out.append(stats(isx(bt).assign()).loc["IS", "sharpe"])
    return np.round(out, 2)

print("=== IC (IS) ===")
for k, s in variants.items():
    print(k, ic_report(s, px, horizons=(24, 72)).mean_ic.round(4).to_dict(), "t:", ic_report(s, px, horizons=(24, 72)).t_stat.round(2).to_dict())

print("\n=== rebalance-phase sensitivity, hold=24 (net Sharpe IS by start-hour) ===")
for k, s in variants.items():
    print(f"{k:24s}", phase_sharpes(s, 24))

# sub-periods & funding contribution for ema24 / ema168, hold 24
for k in ["ema24", "ema168"]:
    bt = isx(backtest(variants[k], px, hold=24, cost_bps=10, funding=fund))
    q = bt.groupby(bt.index.to_period("Q")).net.agg(lambda x: x.mean() / x.std() * np.sqrt(HPY))
    print(f"\n{k}: quarterly net Sharpe:", q.round(2).to_dict())
    print(f"{k}: ann funding drag = {bt.funding.mean() * HPY:.3%}, ann cost drag = {(bt.turnover * 10 / 1e4).mean() * HPY:.3%}, ann gross = {bt.gross.mean() * HPY:.3%}")

# coin attribution: leave-one-coin-out Sharpe and per-coin gross pnl
s = variants["ema24"]
base_sh = stats(isx(backtest(s, px, hold=24, cost_bps=10, funding=fund))).loc["IS", "sharpe"]
loo = {c: stats(isx(backtest(s.drop(columns=c), px.drop(columns=c), hold=24, cost_bps=10, funding=fund))).loc["IS", "sharpe"] - base_sh for c in s.columns}
print("\nema24 leave-one-coin-out ΔSharpe (most negative = coin carrying the result):")
print(pd.Series(loo).sort_values().round(2).head(8).to_dict())
# how often each coin is long / short
r = isx(s).rank(1, pct=True)
print("\nfraction of time in long / short bucket (top 6 each):")
print("long:", (r > 0.8).mean().sort_values(ascending=False).head(6).round(2).to_dict())
print("short:", (r <= 0.2).mean().sort_values(ascending=False).head(6).round(2).to_dict())
