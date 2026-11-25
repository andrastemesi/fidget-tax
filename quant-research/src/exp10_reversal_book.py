"""Experiment 10: tradable daily book from H4. Signal formed 08:00 UTC, held 24h (rebalance once/day)."""
import numpy as np, pandas as pd
from lib import *
P = load_panel(); px = P["perp"]; lp = np.log(px)
rk = lambda d: d.rank(1, pct=True) - 0.5
asia = lp - lp.shift(8); prior = lp.shift(8) - lp.shift(24)          # asia session; previous 16h
tb = P["perp_takerq"].rolling(24).sum() / P["perp_qvol"].rolling(24).sum() - 0.5
at8 = pd.Series(px.index.hour == 8, index=px.index)
def daily(sig): return sig.where(at8, np.nan).ffill()
books = {
  "rev_24h (plain)": daily(-rk(asia + prior)),
  "rev_asia_only": daily(-rk(asia)),
  "rev_asia_weighted (2:1)": daily(-(2 * rk(asia) + rk(prior))),
  "rev_asia_w + fade_taker": daily(-(2 * rk(asia) + rk(prior)) - rk(tb.sub(tb.median(1), axis=0))),
}
rows = []
for k, s in books.items():
    for cost in (5, 10):
        st = stats(backtest_w(xs_z(s.rank(1)).clip(-2, 2), px, speed=1.0, cost_bps=cost, funding=P["funding"]))
        for part in ("IS", "OOS"):
            rows.append(dict(book=k, cost=cost, part="2026" if part == "OOS" else "IS", sharpe=round(st.loc[part, "sharpe"], 2),
                             gross_sh=round(st.loc[part, "gross_sharpe"], 2), ann_ret=round(st.loc[part, "ann_ret"], 3),
                             maxdd=round(st.loc[part, "maxdd"], 3), turn_day=round(st.loc[part, "turn/day"], 2)))
print(pd.DataFrame(rows).pivot_table(index=["book", "cost"], columns="part", values=["gross_sh", "sharpe", "ann_ret", "maxdd"]).round(3).to_string())
