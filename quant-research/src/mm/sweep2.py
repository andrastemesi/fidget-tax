"""Sweep for sticky multi-level MM (sim2). fee=0 in sim; net per fee tier derived from volume."""
import sys, itertools, numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
from sim2 import simulate2, load_events, T
from sweep import IS_DAYS, OOS_DAYS, COINS, FEES
GRID = dict(depth=[0, 2], alpha=[0.0, 0.5, 1.0], max_pos=[1.0, 3.0], imb_thr=[-1.0, 0.3], lat=[5, 50])

def one(args):
    coin, day, grid = args
    p = T / f"{coin}_{day}.npz"
    if not p.exists(): return []
    ev = load_events(p); rows = []
    for vals in itertools.product(*grid.values()):
        kw = dict(zip(grid.keys(), vals)); r = simulate2(ev, **kw)
        rows.append(dict(coin=coin, day=day, **kw, gross=r["gross"], vol=r["vol"], n=r["n_fills"], max_inv=r["max_inv_usd"]))
    return rows

def run(days, coins, grid=GRID):
    with ProcessPoolExecutor(4) as ex:
        df = pd.DataFrame(sum(ex.map(one, [(c, d, grid) for c in coins for d in days]), []))
    for f in FEES: df[f"net@{f}"] = df.gross - df.vol * f * 1e-4
    return df

if __name__ == "__main__":
    part = sys.argv[1]
    df = run(IS_DAYS if part == "IS" else OOS_DAYS, COINS)
    df.to_csv(f"../../results/mm_sweep2_{part}.csv", index=False); print(len(df), "rows")
