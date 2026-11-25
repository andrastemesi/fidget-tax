"""Experiment 2: slow IVP. Longer smoothing/horizons, momentum control, perp backtests w/ fees+funding. IS only."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)
px = P["perp"]
isx = lambda d: d[d.index < IS_END]

# is IVP just a proxy for recent momentum / reversal?
mom = {f"mom_{h}h": np.log(px) - np.log(px.shift(h)) for h in (24, 72, 168)}
for k, m in mom.items():
    c = isx(ivp.ewm(halflife=24).mean()).rank(1).corrwith(isx(m).rank(1), axis=1).mean()
    print(f"xs rank corr(ivp_ema24, {k}) = {c:.3f}")

def neutralize(sig, ctrls):
    """per-timestamp cross-sectional OLS residual of rank(sig) on rank(controls)."""
    S = sig.rank(1, pct=True); C = [c.rank(1, pct=True) for c in ctrls]
    O = np.full(S.shape, np.nan)
    Sv, Cv = S.values, np.stack([c.values for c in C], -1)
    for t in range(len(S)):
        y, X = Sv[t], Cv[t]; ok = ~np.isnan(y) & ~np.isnan(X).any(1)
        if ok.sum() < 10: continue
        Xo = np.c_[np.ones(ok.sum()), X[ok]]
        b, *_ = np.linalg.lstsq(Xo, y[ok], rcond=None)
        O[t, ok] = y[ok] - Xo @ b
    return pd.DataFrame(O, index=sig.index, columns=sig.columns)

sigs = {f"ivp_ema{hl}": ivp.ewm(halflife=hl, min_periods=hl).mean() for hl in (6, 24, 72, 168)}
sigs["ivp_ema24_momneutral"] = neutralize(sigs["ivp_ema24"], list(mom.values()))
for name, s in sigs.items():
    print(f"\n=== {name}: IC vs perp fwd returns (IS) ===")
    print(ic_report(s, px, horizons=(4, 24, 72, 168)).round(4).to_string())

print("\n=== backtests on perps, 10bps/side + funding (IS columns shown) ===")
rows = []
for name, s in sigs.items():
    for hold in (24, 72):
        bt = backtest(s, px, hold=hold, q=0.2, cost_bps=10, funding=P["funding"])
        st = stats(bt).loc["IS"]; st["sig"] = name; st["hold"] = hold; rows.append(st)
print(pd.DataFrame(rows).set_index(["sig", "hold"]).round(3).to_string())
