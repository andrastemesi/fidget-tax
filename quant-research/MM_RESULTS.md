# Market-making research: results

**Bottom line: a retail-fee market maker on Binance USDT-M perps loses money in every configuration tested,
including idealized ones.** The *average* passive fill is adversely selected by ~0.5–1.5 bps *before* the ~2 bps
retail maker fee. Selective-quoting filters reduce volume but not toxicity out-of-sample. A perfect-foresight oracle
shows how good a toxicity predictor would need to be (corr ≈ 0.6 with the next-5s move); real L1 / trade-flow /
cross-venue features reach 0.17–0.34.

## How market making is backtested here
Hourly candles can't test market making. You need every best-bid/offer change and every trade with its aggressor side,
and a **fill model**:

| Component | Implementation (`src/mm/sim.py`, `src/mm/sim2.py`) |
|---|---|
| Data | Binance perp `bookTicker` (every BBO change) + `aggTrades`, 2024-03-24..30 (last week Binance published BBO). Live recording Nov 2026 (`record_live.py`). |
| Order entry | Post-only limit orders at best (and optionally N ticks behind); activation and cancel each delayed by `lat` ms (5 = co-located, 50–100 = cloud). |
| Queue position | Join at the **back** of the displayed queue. Queue ahead shrinks only via trades at our price, or when displayed size drops below our estimate (cancels assumed behind us). Orders resting behind best: unknown queue → parameter α (0 = first, 1 = last) when the level becomes best. |
| Fills | Trades at our price after queue ahead is consumed (partial fills), or any trade through our price (full fill). |
| PnL | Cash + inventory marked to mid; maker fees per tier (2.0 = VIP0, 1.0, 0.0, −0.5 = MM-program rebate). Inventory cap. |
| Validation | Old/new simulators agree at matching settings (−1.28 vs −1.16 bps); unconditional quoting reproduces the survey's realized spread. |
| Discipline | Days 24–28 in-sample, 29–30 held out; live recording split first/second half. |

## Results
| # | Test | Result |
|---|---|---|
| S | Survey of 16 contracts | Realized spread to the passive side −0.5…−1.1 bps (1–60s), every contract. Spread = 1 tick 85–99% of the time. |
| M1/M2 | Imbalance & trade-flow filters, 8 coins × 5 days × 42 configs | Volume falls 5–25×, gross edge stays −1.2…−1.6 bps. Filters pick *back-of-queue* fills (heavy side = long queue = filled only when the level breaks). |
| Q | Fill markouts by queue position | Monotone: front −0.4…−1.7 bps, deep −3…−17 bps. Front helps but is still negative. |
| M3 | "Sticky" multi-level queue-priority strategy, 1,920 runs | Best pooled −0.59 bps gross (5 ms, co-lo). 50 ms: −0.83…−0.93. α barely matters: deep orders become best when price moves *into* them. |
| O | Oracle gate (ALGO) | Perfect 1s foresight: +1.8 bps gross, still < 2 bps fee (latency). Perfect 5s: +4.4 bps, +$645/day. Corr 0.71: +$347/day. Corr 0.45: loses. |
| P | Real predictor (imbalance, micro-price, flow EWMAs, returns), fit IS | OOS corr 0.17–0.34. As a quote gate: IS gross −0.96 → −0.48 bps; OOS no improvement (−1.26 vs −1.06). |
| L | Cross-venue lead (live, local receive clock) | Binance perp leads Kraken (~100 ms). Coinbase leads Binance perps slightly for majors; after a >3 bps Coinbase move in 300 ms, perps follow by +0.5…+1.2 bps over 1 s. As a gate on live data: **no meaningful gain** (see LIVE). |

## LIVE (Nov 2026, 113 min recorded, 16 perps, receive clock)
Lead-lag on the full recording: Coinbase still leads perps for majors (BTC c+1 = 0.34 vs c−1 = 0.20; ETH 0.24 vs 0.18;
XRP/SOL similar). After a >3 bps Coinbase move in 300 ms, perps follow by +0.4…+1.1 bps over 1 s. Kraken lags Binance.

Quoting at best on Binance (depth 0, max_pos 3, $1k clips) and pulling the quote when Coinbase moved adversely over the
last 300 ms:

| Half | Lat | No gate | Gate 3 bps | Gate 1.5 bps | Gate 0.75 bps |
|---|---|---|---|---|---|
| IS (first 56 min) | 20 ms | −0.94 | −0.93 | −0.91 | −0.90 |
| IS | 100 ms | −1.14 | −1.14 | −1.14 | −1.16 |
| OOS (last 56 min) | 20 ms | −0.92 | −0.92 | −0.92 | −0.90 |
| OOS | 100 ms | −1.11 | −1.13 | −1.12 | −1.12 |

(gross bps per traded notional, pooled over 16 coins.) The gate removes ~20% of volume and improves toxicity by
≤0.04 bps. That's far less than the 2 bps fee or the ~1 bps adverse selection. The lead is real, but it's small and it's
already priced in by the time a cloud-latency maker could react. Live recording reproduces the 2024 historical result:
every coin except a noisy ADA/ATOM half is −0.7…−3.8 bps gross.

## Why it fails (economics)
1. Binance perp spreads are 1 tick and the queue is long; you get filled mostly when the level is about to break.
2. Professional makers pay ≤0 fees and sit at the front of the queue via sub-ms latency; a 2 bps retail maker fee is
   larger than the entire spread on most contracts (tick 0.1–3.6 bps).
3. Toxicity prediction at the needed accuracy (≈0.6 corr at 5 s) is beyond public L1 + trade features (≈0.2–0.3).

## What would change it
* Fee tier ≤ 0 (Binance VIP 9 or the market-maker program) **and** sub-10 ms latency (AWS Tokyo, ap-northeast-1).
  Even then, results here are ≈ −0.07…+0.35 bps gross for the best contracts: thin.
* Venues with wider spreads and lower competition (small-cap perps on smaller exchanges, prediction markets), where
  the tick ≫ fee + adverse selection.
* Full L2/L3 data (order-level) to model queue position exactly instead of the α bracket.
