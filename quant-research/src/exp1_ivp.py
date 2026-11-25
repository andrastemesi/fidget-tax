"""Experiment 1: Idiosyncratic Venue Premium (H1). IS only."""
import numpy as np, pandas as pd
from lib import *

P = load_panel()
cb, bn = P["cb"], P["bn_usd"]
prem = np.log(cb) - np.log(bn)
print("coins:", list(cb.columns), "\nhours:", len(cb))
print("\nraw premium (bps) per coin, IS:\n", (prem[prem.index < IS_END].describe().T[["mean", "std", "50%"]] * 1e4).round(1).to_string())
ivp = prem.sub(prem.median(1), axis=0)

# winsorize per-coin to kill bad ticks
ivp = ivp.clip(ivp.quantile(0.005), ivp.quantile(0.995), axis=1)

signals = {
    "ivp_level": ivp,
    "ivp_z24": (ivp - ivp.rolling(24 * 7).mean()) / ivp.rolling(24 * 7).std(),   # vs own 1w history
    "ivp_ema6": ivp.ewm(halflife=6).mean(),
    "d_ivp_1h": ivp.diff(),
    "d_ivp_6h": ivp - ivp.shift(6),
}
for name, s in signals.items():
    print(f"\n=== {name}: IC vs Binance fwd returns (IS) ===")
    print(ic_report(s, P["bn"]).round(4).to_string())
    print(f"--- {name}: IC vs Coinbase fwd returns (IS) ===")
    print(ic_report(s, P["cb"]).round(4).to_string())
