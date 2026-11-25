"""Binance USDT-M perp hourly klines + funding history from data.binance.vision."""
import io, zipfile, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
import pandas as pd
from fetch import COINS, START, END, DATA, get

SYM = {"SHIB": "1000SHIB"}

def months():
    m = START
    while m < END:
        yield m.strftime("%Y-%m"); m = (m + timedelta(days=32)).replace(day=1)

def read_zip(url, header):
    r = get(url)
    if r is None or not r.ok: return None
    z = zipfile.ZipFile(io.BytesIO(r.content))
    return pd.read_csv(z.open(z.namelist()[0]), header=0 if header else None)

def job(coin):
    s = SYM.get(coin, coin) + "USDT"
    for kind in ["perp", "funding"]:
        p = DATA / kind / f"{coin}.csv"; p.parent.mkdir(exist_ok=True)
        if p.exists(): continue
        frames = []
        for tag in months():
            if kind == "perp":
                d = read_zip(f"https://data.binance.vision/data/futures/um/monthly/klines/{s}/1h/{s}-1h-{tag}.zip", False)
                if d is None: continue
                if not str(d.iloc[0, 0]).isdigit(): d = d.iloc[1:]   # some files carry a header row
                d = d.iloc[:, [0, 4, 7, 9, 10]].astype(float); d.columns = ["ts", "close", "qvol", "taker_buy", "taker_buy_q"]
            else:
                d = read_zip(f"https://data.binance.vision/data/futures/um/monthly/fundingRate/{s}/{s}-fundingRate-{tag}.zip", True)
                if d is None: continue
                d = d.iloc[:, [0, 2]]; d.columns = ["ts", "funding"]
            frames.append(d)
        if not frames: print(coin, kind, "NONE", flush=True); continue
        df = pd.concat(frames)
        df["ts"] = pd.to_datetime(df.ts.astype("int64"), unit="ms", utc=True)
        df.drop_duplicates("ts").set_index("ts").sort_index().to_csv(p)
        print(coin, kind, len(df), flush=True)

if __name__ == "__main__":
    with ThreadPoolExecutor(6) as ex: list(ex.map(job, sys.argv[1:] or COINS))
