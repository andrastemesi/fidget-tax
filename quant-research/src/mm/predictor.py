"""Real short-horizon predictor from L1 + trade flow. Fit linear model on IS days, score corr on OOS days.
Features (per quote event): imbalance I, I^3, spread state, trade-flow EWMAs (0.5s, 2s, 10s), recent mid
returns (1s, 5s), last-trade-vs-mid. Target: mid change over next H ms (bps)."""
import sys, numpy as np, pandas as pd
from numba import njit
from sim import load_events, T
from sweep import IS_DAYS, OOS_DAYS

@njit(cache=True)
def flow_feats(t, typ, idx, tpx, tq, tside, nq, hls):
    out = np.zeros((nq, len(hls))); acc_s = np.zeros(len(hls)); acc_a = np.full(len(hls), 1e-9)
    last = t[0]; lastpx = np.full(nq, np.nan); lp = np.nan
    for k in range(len(t)):
        dt = t[k] - last
        if dt > 0:
            for h in range(len(hls)):
                dec = 0.5 ** (dt / hls[h]); acc_s[h] *= dec; acc_a[h] *= dec
            last = t[k]
        j = idx[k]
        if typ[k] == 0:
            v = tpx[j] * tq[j]
            for h in range(len(hls)):
                acc_s[h] += tside[j] * v; acc_a[h] += v
            lp = tpx[j]
        else:
            for h in range(len(hls)): out[j, h] = acc_s[h] / acc_a[h]
            lastpx[j] = lp
    return out, lastpx

def features(path, H=5000):
    ev = load_events(path); d = np.load(path); qt = d["q_t"]
    bid, ask, bq, aq = d["bid"], d["ask"], d["bq"], d["aq"]
    mid = (bid + ask) / 2; tick = np.min((ask - bid)[ask > bid])
    I = (bq - aq) / (bq + aq)
    fl, lastpx = flow_feats(ev["t"], ev["typ"], ev["idx"], ev["tpx"], ev["tq"], ev["tside"], len(qt), np.array([500., 2000., 10000.]))
    def past(ms):
        j = np.clip(np.searchsorted(qt, qt - ms, side="right") - 1, 0, None); return (mid / mid[j] - 1) * 1e4
    jf = np.clip(np.searchsorted(qt, qt + H, side="right") - 1, 0, len(qt) - 1)
    X = pd.DataFrame(dict(I=I, I3=I ** 3, wide=((ask - bid) > 1.5 * tick).astype(float), f05=fl[:, 0], f2=fl[:, 1], f10=fl[:, 2],
                          r1=past(1000), r5=past(5000), ltm=np.nan_to_num((lastpx - mid) / mid * 1e4)))
    y = (mid[jf] / mid - 1) * 1e4
    return X, y, qt

def fit_eval(coin, H=5000, step=20):
    Xs, ys = [], []
    for d in IS_DAYS:
        X, y, _ = features(T / f"{coin}_{d}.npz", H); Xs.append(X.iloc[::step]); ys.append(y[::step])
    X = pd.concat(Xs); y = np.concatenate(ys)
    A = np.c_[np.ones(len(X)), X.values]; beta = np.linalg.lstsq(A, y, rcond=None)[0]
    res = dict(coin=coin, H=H, is_corr=np.corrcoef(A @ beta, y)[0, 1])
    for d in OOS_DAYS:
        Xo, yo, _ = features(T / f"{coin}_{d}.npz", H)
        res[f"oos_corr_{d[-2:]}"] = np.corrcoef(np.c_[np.ones(len(Xo)), Xo.values] @ beta, yo)[0, 1]
    res["oracle_needed"] = "~0.6"
    return res, beta, list(X.columns)

if __name__ == "__main__":
    rows = []
    for coin in sys.argv[1].split(",") if len(sys.argv) > 1 else ["ALGOUSDT", "TRXUSDT", "ADAUSDT", "ONEUSDT"]:
        for H in (1000, 5000):
            r, b, cols = fit_eval(coin, H); rows.append(r)
            if H == 5000: print(coin, "betas:", dict(zip(["c"] + cols, np.round(b, 3))))
    print(pd.DataFrame(rows).round(3).to_string(index=False))
