"""Shared panel loading, IC analysis and cross-sectional long/short backtester."""
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA, RES = ROOT / "data", ROOT / "results"
IS_END = pd.Timestamp("2026-01-01", tz="UTC")   # in-sample: before; out-of-sample: on/after
HPY = 24 * 365

def _load(venue, field="close"):
    out = {}
    for p in sorted((DATA / venue).glob("*.csv")):
        if p.stem == "USDT": continue
        df = pd.read_csv(p, index_col=0); df.index = pd.to_datetime(df.index, utc=True, format="mixed")
        out[p.stem] = df[field]
    return pd.DataFrame(out).sort_index()

def load_panel():
    """Returns dict of aligned hourly DataFrames (index=time, columns=coins)."""
    cb, bn = _load("coinbase"), _load("binance")
    usdt = pd.read_csv(DATA / "coinbase" / "USDT.csv", index_col=0, parse_dates=True)["close"]
    idx = cb.index.union(bn.index)
    idx = pd.date_range(idx.min(), idx.max(), freq="h", tz="UTC")
    coins = sorted(set(cb.columns) & set(bn.columns))
    P = dict(
        cb=cb.reindex(idx)[coins], bn=bn.reindex(idx)[coins],
        cb_vol=_load("coinbase", "volume").reindex(idx)[coins],
        bn_qvol=_load("binance", "qvol").reindex(idx)[coins],
        bn_taker=_load("binance", "taker_buy").reindex(idx)[coins],
        bn_vol=_load("binance", "volume").reindex(idx)[coins],
        usdt=usdt.reindex(idx).ffill(),
    )
    # a missing Coinbase candle means no trades that hour -> stale, keep NaN (don't ffill into a signal)
    P["bn_usd"] = P["bn"].mul(P["usdt"], axis=0)
    if (DATA / "perp").exists():
        P["perp"] = _load("perp").reindex(idx).reindex(columns=coins)
        P["perp_qvol"] = _load("perp", "qvol").reindex(idx).reindex(columns=coins)
        P["perp_takerq"] = _load("perp", "taker_buy_q").reindex(idx).reindex(columns=coins)
        f = _load("funding", "funding")
        f.index = pd.to_datetime(f.index, utc=True, format="mixed").floor("h")
        f = f.groupby(level=0).sum()
        P["funding"] = f.reindex(idx).reindex(columns=coins).fillna(0.0)  # rate paid by longs at that hour
    return P

def fwd_ret(px, h, lag=1):
    """log return from close of t+lag to close of t+lag+h (signal known at close t)."""
    lp = np.log(px)
    return lp.shift(-(lag + h)) - lp.shift(-lag)

def rank_ic(signal, fwd, min_n=8):
    s, f = signal.where(fwd.notna()), fwd.where(signal.notna())
    n = s.notna().sum(1)
    ic = s.rank(1).corrwith(f.rank(1), axis=1)
    return ic[n >= min_n]

def ic_report(signal, px, horizons=(1, 4, 12, 24), lag=1, sample="is"):
    rows = {}
    for h in horizons:
        ic = rank_ic(signal, fwd_ret(px, h, lag))
        ic = ic[ic.index < IS_END] if sample == "is" else ic[ic.index >= IS_END] if sample == "oos" else ic
        # overlap-adjusted t-stat: daily-averaged IC, effective n = days / ceil(h/24)
        d = ic.resample("D").mean().dropna()
        rows[h] = dict(mean_ic=ic.mean(), t_stat=d.mean() / d.std() * np.sqrt(len(d) / np.ceil(h / 24)), n=len(ic))
    return pd.DataFrame(rows).T

def backtest(signal, px, hold=1, q=0.2, cost_bps=10.0, lag=1, min_n=8, funding=None):
    """Dollar-neutral L/S: long top-q, short bottom-q by signal, equal-weight, gross 1 per side.
    Rebalanced every `hold` hours (weights held constant between). Signal at close t, trade at close t+lag.
    cost_bps charged per unit of one-way turnover (per side, e.g. 10bps taker+slippage)."""
    sig = signal.copy()
    valid = sig.notna() & px.notna()
    sig = sig.where(valid)
    n = sig.notna().sum(1)
    r = sig.rank(1, pct=True)
    w = (r > 1 - q).astype(float) - (r <= q).astype(float)
    w = w.where(n >= min_n, 0.0).fillna(0.0)
    w = w.div(w.clip(lower=0).sum(1).replace(0, np.nan), axis=0).fillna(0.0).where(w >= 0, 0) + \
        w.div(-w.clip(upper=0).sum(1).replace(0, np.nan), axis=0).fillna(0.0).where(w < 0, 0)
    if hold > 1:
        keep = np.arange(len(w)) % hold == 0
        w = w.where(pd.Series(keep, index=w.index), np.nan).ffill().fillna(0.0)
    w = w.shift(lag).fillna(0.0)                      # executes `lag` bars after signal
    ret = px.pct_change(fill_method=None).fillna(0.0)
    gross = (w.shift(1).fillna(0.0) * ret).sum(1)      # weights set at close t earn t->t+1
    turn = w.diff().abs().sum(1).fillna(0.0)
    fund = (w.shift(1).fillna(0.0) * funding.reindex_like(w).fillna(0.0)).sum(1) if funding is not None else 0.0
    net = gross - turn * cost_bps / 1e4 - fund
    return pd.DataFrame(dict(gross=gross, net=net, turnover=turn, funding=fund))

def stats(bt, col="net"):
    def one(x):
        if len(x) == 0 or x.std() == 0: return dict(ann_ret=np.nan, sharpe=np.nan, maxdd=np.nan, turn_day=np.nan)
        eq = (1 + x).cumprod()
        return dict(ann_ret=x.mean() * HPY, sharpe=x.mean() / x.std() * np.sqrt(HPY),
                    maxdd=(eq / eq.cummax() - 1).min(), hit=(x.resample("D").sum() > 0).mean())
    out = {}
    for name, part in [("IS", bt[bt.index < IS_END]), ("OOS", bt[bt.index >= IS_END])]:
        d = one(part[col]); d["turn/day"] = part.turnover.mean() * 24; d["gross_sharpe"] = one(part.gross)["sharpe"]
        out[name] = d
    return pd.DataFrame(out).T

def xs_z(df):
    return df.sub(df.mean(1), axis=0).div(df.std(1), axis=0)

def backtest_w(target, px, speed=0.1, cost_bps=10.0, lag=1, funding=None, gross=2.0):
    """Continuous-weight backtest. `target` = desired weights (any scale, made dollar-neutral & gross-normalized).
    Positions move a fraction `speed` toward target each hour (turnover control)."""
    T = target.where(px.notna())
    T = T.sub(T.mean(1), axis=0)
    T = T.div(T.abs().sum(1).replace(0, np.nan), axis=0).mul(gross).fillna(0.0).shift(lag).fillna(0.0)
    Tv, W = T.values, np.zeros(T.shape)
    for t in range(1, len(T)):
        W[t] = W[t - 1] + speed * (Tv[t] - W[t - 1])
    w = pd.DataFrame(W, index=T.index, columns=T.columns)
    ret = px.pct_change(fill_method=None).fillna(0.0)
    g = (w.shift(1).fillna(0.0) * ret).sum(1)
    turn = w.diff().abs().sum(1).fillna(0.0) / 2   # one-way turnover per side (gross 2 => 1 per side)
    fund = (w.shift(1).fillna(0.0) * funding.reindex_like(w).fillna(0.0)).sum(1) if funding is not None else 0.0
    net = g - w.diff().abs().sum(1).fillna(0.0) * cost_bps / 1e4 - fund
    return pd.DataFrame(dict(gross=g, net=net, turnover=turn, funding=fund))
