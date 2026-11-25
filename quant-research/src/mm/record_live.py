"""Live tick recorder: Binance USDT-M perp bookTicker + aggTrade, Coinbase spot ticker, Kraken spot BBO.
Writes data/live/<venue>/<YYYYmmddHH>.jsonl.gz; each line = {"r": local_recv_ns, "m": raw message}."""
import asyncio, gzip, json, time, sys
from pathlib import Path
import websockets

OUT = Path(__file__).resolve().parents[2] / "data" / "live"
COINS = ["BTC", "ETH", "SOL", "DOGE", "XRP", "ADA", "LINK", "AVAX", "ALGO", "XLM", "HBAR", "ATOM", "FIL", "ARB", "OP", "SUI"]

class Sink:
    def __init__(self, venue): self.venue, self.hour, self.f = venue, None, None
    def write(self, msg):
        g = time.gmtime(); h = time.strftime("%Y%m%d%H", g) + f"{g.tm_min // 10}0"
        if h != self.hour:
            if self.f: self.f.close()
            p = OUT / self.venue / f"{h}.jsonl.gz"; p.parent.mkdir(parents=True, exist_ok=True)
            self.f, self.hour = gzip.open(p, "at", compresslevel=3), h
        self.f.write(json.dumps({"r": time.time_ns(), "m": msg}, separators=(",", ":")) + "\n")

async def run(venue, url, sub=None, keepalive=None):
    sink, n = Sink(venue), 0
    while True:
        try:
            async with websockets.connect(url, open_timeout=15, ping_interval=20, max_size=2**23) as ws:
                if sub: await ws.send(json.dumps(sub))
                print(venue, "connected", flush=True)
                async for raw in ws:
                    sink.write(raw if isinstance(raw, str) else raw.decode()); n += 1
                    if n % 200000 == 0: print(venue, n, flush=True)
        except Exception as e:
            print(venue, "reconnect after", type(e).__name__, e, flush=True); await asyncio.sleep(3)

async def main():
    q_streams = "/".join(f"{c.lower()}usdt@bookTicker" for c in COINS)
    t_streams = "/".join(f"{c.lower()}usdt@aggTrade" for c in COINS)   # aggTrade moved to /market endpoint
    kr = {"DOGE": "XDG"}
    await asyncio.gather(
        run("binance_perp", f"wss://fstream.binance.com/stream?streams={q_streams}"),
        run("binance_perp_trades", f"wss://fstream.binance.com/market/stream?streams={t_streams}"),
        run("coinbase", "wss://ws-feed.exchange.coinbase.com",
            {"type": "subscribe", "product_ids": [f"{c}-USD" for c in COINS], "channels": ["ticker"]}),
        run("kraken", "wss://ws.kraken.com/v2",
            {"method": "subscribe", "params": {"channel": "ticker", "symbol": [f"{c}/USD" for c in COINS], "event_trigger": "bbo"}}),
    )

if __name__ == "__main__":
    asyncio.run(main())
