import pandas as pd
from lib import *; import signals
P = load_panel(); S = signals.build(P)
isx = lambda d: d[d.index < IS_END]
rows = []
for k, tgt in S.items():
    for speed in (0.02, 0.05, 0.1):
        for cost in (5, 10):
            bt = isx(backtest_w(tgt, P["perp"], speed=speed, cost_bps=cost, funding=P["funding"]))
            st = stats(bt).loc["IS"]
            rows.append(dict(sig=k, speed=speed, cost=cost, sharpe=round(st.sharpe, 2), gross_sh=round(st.gross_sharpe, 2),
                             ann_ret=round(st.ann_ret, 3), maxdd=round(st.maxdd, 3), turn_day=round(st["turn/day"], 2)))
print(pd.DataFrame(rows).to_string(index=False))
