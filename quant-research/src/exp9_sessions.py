"""Experiment 9 (H4): session handoff. Do Asia-session (offshore) moves revert and US-session moves continue?
Signal = cross-sectional coin return within a UTC session window; prediction = next 24h return starting 1h after session end."""
import numpy as np, pandas as pd
from lib import *
P = load_panel(); px = P["perp"]; lp = np.log(px)
SESS = {"asia_00_08": (0, 8), "europe_08_14": (8, 14), "us_14_21": (14, 21), "late_21_24": (21, 24)}

def session_signal(a, b):
    """value at hour b (end of session) = log return a->b, demeaned cross-sectionally; NaN elsewhere."""
    r = lp - lp.shift(b - a)
    r = r.sub(r.mean(1), axis=0)
    return r.where(pd.Series(r.index.hour == (b % 24), index=r.index), np.nan)

res = {}
for k, (a, b) in SESS.items():
    s = session_signal(a, b)
    for h in (8, 24, 72):
        ic = rank_ic(s, fwd_ret(px, h, lag=1)).dropna()
        for part, x in [("IS", ic[ic.index < IS_END]), ("2026", ic[ic.index >= IS_END])]:
            res[(k, h, part)] = (x.mean(), x.mean() / x.std() * np.sqrt(len(x) / np.ceil(h / 24)), len(x))
df = pd.DataFrame(res, index=["ic", "t", "n"]).T
print(df.unstack(2).round(3).to_string())

# taker-flow split of the asia move: is the reversal stronger when asia move was taker-driven?
tq, qv = P["perp_takerq"], P["perp_qvol"]
imb = (tq.rolling(8).sum() / qv.rolling(8).sum() - 0.5)
imb = imb.sub(imb.median(1), axis=0)
s_asia = session_signal(0, 8)
hi = s_asia.where(imb.abs().rank(1, pct=True) > 0.5); lo = s_asia.where(imb.abs().rank(1, pct=True) <= 0.5)
for nm, s in [("asia move | high |taker imb|", hi), ("asia move | low |taker imb|", lo)]:
    ic = rank_ic(s, fwd_ret(px, 24), min_n=5).dropna()
    print(nm, "IS", round(ic[ic.index < IS_END].mean(), 4), "2026", round(ic[ic.index >= IS_END].mean(), 4))
