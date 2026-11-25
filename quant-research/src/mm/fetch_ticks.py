"""Download Binance USDT-M perp bookTicker (BBO) + aggTrades for coin/day; store compact .npz."""
import io, zipfile, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, pandas as pd, requests
OUT = Path(__file__).resolve().parents[2] / "data" / "ticks"
B = "https://data.binance.vision/data/futures/um/daily"
S = requests.Session()

def csv_from_zip(url):
    r = S.get(url, timeout=300)
    if not r.ok: return None
    z = zipfile.ZipFile(io.BytesIO(r.content))
    f = z.open(z.namelist()[0]); first = f.readline(); f = z.open(z.namelist()[0])
    hdr = 0 if not first[:1].isdigit() else None
    return pd.read_csv(f, header=hdr)

def job(args):
    sym, day = args
    p = OUT / f"{sym}_{day}.npz"
    if p.exists(): return f"{sym} {day} cached"
    bt = csv_from_zip(f"{B}/bookTicker/{sym}/{sym}-bookTicker-{day}.zip")
    tr = csv_from_zip(f"{B}/aggTrades/{sym}/{sym}-aggTrades-{day}.zip")
    if bt is None or tr is None: return f"{sym} {day} MISSING"
    bt = bt.iloc[:, :7]; bt.columns = ["uid", "bid", "bq", "ask", "aq", "tt", "et"]
    tr = tr.iloc[:, :7]; tr.columns = ["id", "px", "qty", "f", "l", "t", "buyer_maker"]
    bm = tr.buyer_maker.astype(str).str.lower().isin(["true", "1"])
    OUT.mkdir(parents=True, exist_ok=True)
    np.savez(p, q_t=bt.tt.values.astype("int64"), bid=bt.bid.values, bq=bt.bq.values, ask=bt.ask.values, aq=bt.aq.values,
             t_t=tr.t.values.astype("int64"), t_px=tr.px.values, t_qty=tr.qty.values,
             t_side=np.where(bm, -1, 1).astype("int8"))   # +1 = aggressive buy (hits ask), -1 = aggressive sell
    return f"{sym} {day} quotes={len(bt)} trades={len(tr)}"

if __name__ == "__main__":
    syms, days = sys.argv[1].split(","), sys.argv[2].split(",")
    with ThreadPoolExecutor(4) as ex:
        for m in ex.map(job, [(s, d) for s in syms for d in days]): print(m, flush=True)
