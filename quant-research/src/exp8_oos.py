"""Experiment 8: ONE-SHOT out-of-sample test of frozen finalists (2026-01-01 .. 2026-10-31)."""
import numpy as np, pandas as pd
from lib import *; import signals
P = load_panel(); S = signals.build(P)
rows, curves = [], {}
configs = [("F1_ivp24", 0.02), ("F1_ivp24", 0.05), ("F2_divergence", 0.05)]
for k, speed in configs:
    for cost in (5, 10):
        for lag in (1, 2):
            bt = backtest_w(S[k], P["perp"], speed=speed, cost_bps=cost, lag=lag, funding=P["funding"])
            st = stats(bt)
            for part in ("IS", "OOS"):
                rows.append(dict(sig=k, speed=speed, cost=cost, lag=lag, part=part, sharpe=round(st.loc[part, "sharpe"], 2),
                                 gross_sh=round(st.loc[part, "gross_sharpe"], 2), ann_ret=round(st.loc[part, "ann_ret"], 3),
                                 maxdd=round(st.loc[part, "maxdd"], 3), hit_days=round(st.loc[part, "hit"], 2)))
            if lag == 1 and cost == 10: curves[f"{k} s={speed}"] = bt
df = pd.DataFrame(rows)
print(df.pivot_table(index=["sig", "speed", "cost", "lag"], columns="part", values=["sharpe", "gross_sh", "ann_ret", "maxdd"]).round(3).to_string())
bt = curves["F1_ivp24 s=0.02"]; o = bt[bt.index >= IS_END]
print("\nF1 s=0.02 10bps OOS monthly net returns:"); print(o.net.resample("ME").sum().round(4).to_string())
pd.DataFrame({k: (1 + v.net).cumprod() for k, v in curves.items()}).resample("D").last().to_csv(RES / "equity_curves.csv")
