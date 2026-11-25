# Cross-venue crypto alpha research (autonomous loop)

**Bottom line: no tradable edge found.** The best idea (H1: coin-specific Coinbase-vs-Binance premium) showed
a real in-sample signal (IC ≈ 0.02, t ≈ 3–4, net Sharpe ≈ 1.9 after 10 bps/side + funding) and then
**failed out-of-sample in 2026 (net Sharpe −1.5, gross −0.5)**. Two follow-up hypotheses also failed.
Nothing here should be traded.

## Data (all free, public; `src/fetch.py`, `src/fetch_perp.py`)
| Source | What | Span |
|---|---|---|
| Coinbase Exchange API | hourly OHLCV, 30 coins vs USD, plus USDT-USD | Oct 2024 – Oct 2026 |
| Binance via data.binance.vision | hourly spot klines (incl. taker-buy vol), USDT-M perp klines, funding history | Oct 2024 – Oct 2026 |
| Kraken | spot hourly (API only gives last 720h), perp funding (~1y) | fetched, too short to use |
| Binance main API | **geo-blocked (HTTP 451)** from this server; the bulk-dump mirror works | — |
| XTX Markets | market maker, **no public market data** | — |

Data lives in `data/` (git-ignored); rerun the fetchers to rebuild it (~15 min).

## Method
* Universe: 30 large/mid caps on both venues. Hourly. **IS = Oct 2024–Dec 2025, OOS = 2026** (touched once for finalists).
* Signal at close of hour t → trade at close of t+1 (also stress-tested at t+2).
* Implemented on Binance perps, dollar-neutral long/short; costs 5 or 10 bps per side + actual funding paid/received.
* Pre-registered hypotheses: `HYPOTHESES.md`. Full log including failures: `results/LOG.md`.

## Results summary
| # | Hypothesis | IS | 2026 | Verdict |
|---|---|---|---|---|
| H1 | Coin-specific US (Coinbase) premium predicts relative returns | IC 0.022 @24h (t 3.2); net Sharpe 1.9 | net Sharpe −1.5, IC ≈ −0.005 | **Failed OOS** (decay, not costs) |
| H2 | Premium *shocks* (Δ) predict | IC ≈ 0 | — | Rejected in IS |
| H3 | Fade offshore perp taker flow; combine with H1 | IC 0.015 @4h; divergence IC 0.025 (t 4.0) | weaker but mostly positive IC; strategy net −2.7 | Real-ish signal, **untradable after costs** |
| H4 | Asia-session moves revert, US-session moves continue | All sessions revert; Asia 3× stronger | asymmetry faded | Generic reversal, **untradable after costs** |

## Lessons
1. IC ≠ PnL: the highest-IC signal (H3 divergence) was the worst strategy because its edge decays in hours and turnover eats it.
2. Free hourly data + 5–10 bps taker costs is a hard regime: every signal with sub-day horizon died on costs.
3. ~75 configurations were tried in IS; an IS Sharpe ≈ 2 from that many tries is about what selection bias alone can produce. The OOS test caught it.

## What could change the answer
* Maker execution (≤2 bps, needs live order-book simulation) — H3 had gross IS Sharpe ≈ 2.2–2.5.
* Tick/order-book data (Tardis/Kaiko) to measure the premium at synchronized timestamps instead of candle closes.
* A longer history (Coinbase back to 2021) to test whether H1 is regime-dependent (it worked in US-retail-driven months).

## Reproduce
```
pip install pandas numpy scipy
python src/fetch.py && python src/fetch_perp.py
cd src && python exp1_ivp.py   # … through exp10_reversal_book.py; outputs in results/
```
