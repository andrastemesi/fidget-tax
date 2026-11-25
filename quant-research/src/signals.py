"""Final signal definitions (frozen before OOS)."""
import numpy as np
from lib import xs_z, IS_END

def build(P):
    prem = np.log(P["cb"]) - np.log(P["bn_usd"])
    ivp = prem.sub(prem.median(axis=1), axis=0)
    q = ivp[ivp.index < IS_END]                                         # clip bounds from IS only (no lookahead)
    ivp = ivp.clip(q.quantile(0.005), q.quantile(0.995), axis=1)
    ivp24 = ivp.ewm(halflife=24, min_periods=24).mean()
    tb = P["perp_takerq"].rolling(24).sum() / P["perp_qvol"].rolling(24).sum() - 0.5
    tb_x = tb.sub(tb.median(axis=1), axis=0)
    rk = lambda d: d.rank(1, pct=True) - 0.5
    return {"F1_ivp24": xs_z(ivp24.rank(1)).clip(-2, 2),
            "F2_divergence": xs_z(rk(ivp24) - rk(tb_x)).clip(-2, 2)}
