"""Post-OOS diagnostic (NOT used for selection): monthly IC of components over full sample."""
import numpy as np, pandas as pd
from lib import *
P = load_panel()
prem = np.log(P["cb"]) - np.log(P["bn_usd"])
ivp = prem.sub(prem.median(axis=1), axis=0)
ivp24 = ivp.clip(-0.01, 0.01).ewm(halflife=24, min_periods=24).mean()
tb = P["perp_takerq"].rolling(24).sum() / P["perp_qvol"].rolling(24).sum() - 0.5
px = P["perp"]
out = pd.DataFrame({
  "ivp24_IC24": rank_ic(ivp24, fwd_ret(px, 24)).resample("ME").mean(),
  "fade_taker_IC4": rank_ic(-tb, fwd_ret(px, 4)).resample("ME").mean(),
  "prem_xs_disp_bps": (ivp.abs().median(axis=1) * 1e4).resample("ME").mean(),
  "cb_usd_vol_share": ((P["cb_vol"] * P["cb"]).sum(1) / P["perp_qvol"].sum(1)).resample("ME").mean(),
})
print(out.round(4).to_string())
