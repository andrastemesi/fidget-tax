"""Parameter sweep across contracts x days. Runs at fee=0 and derives net PnL for each fee tier from volume.
Usage: python sweep.py <IS|OOS> [coins]"""
import sys, itertools, numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
from sim import load_events, simulate, T

IS_DAYS = ["2024-03-24", "2024-03-25", "2024-03-26", "2024-03-27", "2024-03-28"]
OOS_DAYS = ["2024-03-29", "2024-03-30"]
COINS = ["ALGOUSDT", "ONEUSDT", "ADAUSDT", "GALAUSDT", "FILUSDT", "ATOMUSDT", "TRXUSDT", "DOGEUSDT"]
FEES = [2.0, 1.0, 0.0, -0.5]
GRID = dict(imb_thr=[-1.0, 0.0, 0.2, 0.3, 0.4, 0.5, 0.6], flow_thr=[1.0, 0.5, 0.2], skew_at=[1e9, 2.0])

def one(args):
    coin, day, grid = args
    p = T / f"{coin}_{day}.npz"
    if not p.exists(): return []
    ev = load_events(p); rows = []
    for vals in itertools.product(*grid.values()):
        kw = dict(zip(grid.keys(), vals))
        r = simulate(ev, fee_bps=0.0, **kw)
        rows.append(dict(coin=coin, day=day, **kw, gross=r["gross"], vol=r["vol"], n=r["n_fills"], end_inv=r["end_inv_usd"]))
    return rows

def run(days, coins, grid=GRID):
    with ProcessPoolExecutor(4) as ex:
        rows = sum(ex.map(one, [(c, d, grid) for c in coins for d in days]), [])
    df = pd.DataFrame(rows)
    for f in FEES: df[f"net@{f}"] = df.gross - df.vol * f * 1e-4
    return df

if __name__ == "__main__":
    part = sys.argv[1]; coins = sys.argv[2].split(",") if len(sys.argv) > 2 else COINS
    df = run(IS_DAYS if part == "IS" else OOS_DAYS, coins)
    df.to_csv(f"../../results/mm_sweep_{part}.csv", index=False)
    print(len(df), "rows")
