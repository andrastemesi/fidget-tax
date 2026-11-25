"""Experiment 6 (H3): offshore taker-imbalance divergence. IS only."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)
px = P["perp"]
isx = lambda d: d[d.index < IS_END]

tb = P["perp_takerq"].rolling(24).sum() / P["perp_qvol"].rolling(24).sum() - 0.5   # 24h perp taker-buy share
tb_x = tb.sub(tb.median(axis=1), axis=0)
ivp24 = ivp.ewm(halflife=24, min_periods=24).mean()
# Coinbase share of USD volume (US-flow intensity), vs own 30d norm
cbshare = (P["cb_vol"] * P["cb"]).rolling(24).sum() / P["perp_qvol"].rolling(24).sum()
cbshare_dev = np.log(cbshare) - np.log(cbshare).rolling(720, min_periods=240).mean()

rk = lambda d: d.rank(1, pct=True) - 0.5
sigs = {
    "taker_imb24": tb_x,
    "neg_taker_imb24 (fade offshore)": -tb_x,
    "ivp24": ivp24,
    "divergence: rk(ivp)-rk(taker)": rk(ivp24) - rk(tb_x),
    "cbshare_dev": cbshare_dev,
    "ivp24 * high cbshare": rk(ivp24) * (rk(cbshare_dev) > 0),
}
for k, s in sigs.items():
    r = ic_report(s, px, horizons=(4, 24, 72))
    print(f"{k:36s} IC:", r.mean_ic.round(4).to_dict(), " t:", r.t_stat.round(2).to_dict())
print("\nxs corr(ivp24, taker_imb24):", round(isx(rk(ivp24)).corrwith(isx(rk(tb_x)), axis=1).mean(), 3))
