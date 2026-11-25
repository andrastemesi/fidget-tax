"""Convert recorded live streams into per-coin arrays.
Binance perp -> data/ticks_live/<SYM>_live.npz (same format as historical; exchange timestamps) plus local-receive
time arrays (q_r, t_r). Coinbase / Kraken -> BBO with local receive time, for lead-lag tests."""
import gzip, json
from collections import defaultdict
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
LIVE, OUT = ROOT / "data" / "live", ROOT / "data" / "ticks_live"

def lines(venue):
    for p in sorted((LIVE / venue).glob("*.jsonl.gz")):
        try:
            with gzip.open(p, "rt") as f:
                for ln in f:
                    try: yield json.loads(ln)
                    except json.JSONDecodeError: break   # truncated tail
        except (EOFError, OSError):
            continue   # file still being written

def convert():
    OUT.mkdir(parents=True, exist_ok=True)
    Q, Tr = defaultdict(list), defaultdict(list)
    import itertools
    for rec in itertools.chain(lines("binance_perp"), lines("binance_perp_trades")):
        m = json.loads(rec["m"]); d = m.get("data", m); r = rec["r"] // 1_000_000
        if d.get("e") == "bookTicker":
            Q[d["s"]].append((d["T"], r, float(d["b"]), float(d["B"]), float(d["a"]), float(d["A"])))
        elif d.get("e") == "aggTrade":
            Tr[d["s"]].append((d["T"], r, float(d["p"]), float(d["q"]), -1 if d["m"] else 1))
    for s in Q:
        q = np.array(Q[s]); t = np.array(Tr[s]) if Tr[s] else np.zeros((0, 5))
        q = q[np.argsort(q[:, 0], kind="stable")]; t = t[np.argsort(t[:, 0], kind="stable")] if len(t) else t
        np.savez(OUT / f"{s}_live.npz", q_t=q[:, 0].astype("int64"), q_r=q[:, 1].astype("int64"), bid=q[:, 2], bq=q[:, 3],
                 ask=q[:, 4], aq=q[:, 5], t_t=t[:, 0].astype("int64"), t_r=t[:, 1].astype("int64"), t_px=t[:, 2],
                 t_qty=t[:, 3], t_side=t[:, 4].astype("int8"))
    # spot venues: local receive time + mid
    for venue in ("coinbase", "kraken"):
        S = defaultdict(list)
        for rec in lines(venue):
            m = json.loads(rec["m"]); r = rec["r"] // 1_000_000
            if venue == "coinbase" and m.get("type") == "ticker" and m.get("best_bid"):
                S[m["product_id"].split("-")[0]].append((r, float(m["best_bid"]), float(m["best_ask"])))
            if venue == "kraken" and m.get("channel") == "ticker":
                for x in m.get("data", []):
                    S[x["symbol"].split("/")[0].replace("XDG", "DOGE")].append((r, float(x["bid"]), float(x["ask"])))
        for c, v in S.items():
            a = np.array(v); np.savez(OUT / f"{venue}_{c}.npz", r=a[:, 0].astype("int64"), bid=a[:, 1], ask=a[:, 2])
    print("converted:", sorted(p.name for p in OUT.glob("*.npz"))[:60])

if __name__ == "__main__":
    convert()
