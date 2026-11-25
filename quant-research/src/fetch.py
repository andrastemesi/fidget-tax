"""Download hourly OHLCV from Coinbase (USD), Binance (USDT, bulk dumps), Kraken (USD, last 720h)
plus Kraken perp funding. Saves parquet-free CSVs into data/."""
import io, zipfile, time, sys, json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path
import pandas as pd, requests

DATA = Path(__file__).resolve().parents[1] / "data"
COINS = ["BTC","ETH","SOL","XRP","DOGE","ADA","AVAX","LINK","LTC","DOT","BCH","UNI","AAVE","ATOM",
         "NEAR","XLM","FIL","ETC","ARB","OP","APT","SUI","INJ","LDO","CRV","SHIB","HBAR","ALGO","GRT","SEI"]
START = datetime(2024, 10, 1, tzinfo=timezone.utc)
END = datetime(2026, 11, 1, tzinfo=timezone.utc)
S = requests.Session(); S.headers["User-Agent"] = "research-client"

def get(url, **kw):
    for i in range(6):
        try:
            r = S.get(url, timeout=30, **kw)
            if r.status_code == 429: time.sleep(2 ** i); continue
            return r
        except requests.RequestException:
            time.sleep(2 ** i)
    return None

def coinbase(coin):
    out, t = [], START
    while t < END:
        t2 = min(t + timedelta(hours=300), END)
        r = get(f"https://api.exchange.coinbase.com/products/{coin}-USD/candles",
                params=dict(granularity=3600, start=t.isoformat(), end=t2.isoformat()))
        if r is not None and r.ok: out += r.json()
        t = t2; time.sleep(0.12)
    if not out: return None
    df = pd.DataFrame(out, columns=["ts","low","high","open","close","volume"])
    df["ts"] = pd.to_datetime(df.ts, unit="s", utc=True)
    return df.drop_duplicates("ts").set_index("ts").sort_index()

def binance(coin):
    frames, m = [], START
    while m < END:
        tag = m.strftime("%Y-%m")
        r = get(f"https://data.binance.vision/data/spot/monthly/klines/{coin}USDT/1h/{coin}USDT-1h-{tag}.zip")
        if r is not None and r.ok:
            z = zipfile.ZipFile(io.BytesIO(r.content))
            d = pd.read_csv(z.open(z.namelist()[0]), header=None)
            frames.append(d.iloc[:, [0,1,2,3,4,5,7,8,9]])
        m = (m + timedelta(days=32)).replace(day=1)
    if not frames: return None
    df = pd.concat(frames); df.columns = ["ts","open","high","low","close","volume","qvol","trades","taker_buy"]
    ts = df.ts.astype("int64"); ts = ts.where(ts < 1e14, ts // 1000)  # 2025+ dumps are in microseconds
    df["ts"] = pd.to_datetime(ts, unit="ms", utc=True)
    return df.drop_duplicates("ts").set_index("ts").sort_index()

def kraken(coin):
    pair = {"BTC": "XBTUSD", "DOGE": "XDGUSD"}.get(coin, f"{coin}USD")
    r = get("https://api.kraken.com/0/public/OHLC", params=dict(pair=pair, interval=60))
    if r is None or not r.ok or r.json().get("error"): return None
    res = r.json()["result"]; k = [k for k in res if k != "last"][0]
    df = pd.DataFrame(res[k], columns=["ts","open","high","low","close","vwap","volume","count"]).astype(float)
    df["ts"] = pd.to_datetime(df.ts, unit="s", utc=True)
    return df.set_index("ts")

def kraken_funding(coin):
    sym = "PF_XBTUSD" if coin == "BTC" else f"PF_{coin}USD"
    r = get("https://futures.kraken.com/derivatives/api/v4/historicalfundingrates", params=dict(symbol=sym))
    if r is None or not r.ok: return None
    rates = r.json().get("rates", [])
    if not rates: return None
    df = pd.DataFrame(rates); df["ts"] = pd.to_datetime(df.timestamp, utc=True)
    return df.set_index("ts")[["fundingRate","relativeFundingRate"]]

def job(coin):
    msg = [coin]
    for name, fn in [("coinbase", coinbase), ("binance", binance), ("kraken", kraken), ("krakenfund", kraken_funding)]:
        p = DATA / name / f"{coin}.csv"; p.parent.mkdir(parents=True, exist_ok=True)
        if p.exists(): msg.append(f"{name}=cached"); continue
        df = fn(coin)
        if df is None or df.empty: msg.append(f"{name}=NONE"); continue
        df.to_csv(p); msg.append(f"{name}={len(df)}")
    print(" ".join(msg), flush=True)

if __name__ == "__main__":
    coins = sys.argv[1:] or COINS
    with ThreadPoolExecutor(4) as ex: list(ex.map(job, coins))
