"""Experiment 5: monetization. Continuous signal weights + partial adjustment. IS only."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)
px, fund = P["perp"], P["funding"]
isx = lambda d: d[d.index < IS_END]

sigs = {"ema24": ivp.ewm(halflife=24, min_periods=24).mean(),
        "dyn": ivp.ewm(halflife=24, min_periods=24).mean() - ivp.rolling(720, min_periods=240).mean()}
rows = []
for name, s in sigs.items():
    tgt = xs_z(s.rank(1)).clip(-2, 2)       # rank-gaussianish target
    for speed in (0.02, 0.05, 0.1):
        for cost in (5, 10):
            bt = isx(backtest_w(tgt, px, speed=speed, cost_bps=cost, funding=fund))
            d = bt.net.resample("D").sum()
            st = stats(bt).loc["IS"]
            rows.append(dict(sig=name, speed=speed, cost=cost, sharpe=round(st.sharpe, 2), gross_sh=round(st.gross_sharpe, 2),
                             ann_ret=round(st.ann_ret, 3), turn_day=round(st["turn/day"], 2), maxdd=round(st.maxdd, 3),
                             sh_ex_top10d=round(d.drop(d.nlargest(10).index).pipe(lambda x: x.mean() / x.std() * np.sqrt(365)), 2)))
print(pd.DataFrame(rows).to_string(index=False))
