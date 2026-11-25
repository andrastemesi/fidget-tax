# Market-making research — pre-registered hypotheses

Data: Binance USDT-M perps, full best-bid/offer stream + every aggregated trade (aggressor side), 2024-03-24..30
(the last week Binance published BBO history). Days 24–28 = in-sample (IS), 29–30 = out-of-sample (OOS).
Plus a live recording (Nov 2026) of Binance perps / Coinbase / Kraken for a recent second OOS.

Survey fact (before any strategy): realized spread to the *average* passive fill is −0.5 to −1.1 bps at 1–60s,
before a ~2 bps retail maker fee. Unconditional quoting loses. Any edge must come from *selection*.

## M1 — Queue-imbalance filter
L1 imbalance `I = (bidQty − askQty)/(bidQty + askQty)` predicts the next mid move. Quoting only on the side the book
is *heavy* on (bid when I ≫ 0, ask when I ≪ 0) avoids being run over. Test: markout of passive fills by I bucket.

## M2 — Trade-flow toxicity filter
Recent aggressor imbalance (last N seconds of signed volume) predicts continuation. Pull the side being hit by
persistent flow.

## M3 — Large-tick sweet spot
Profit is only possible where tick (≈ spread) > 2×fee + adverse selection. Contracts with tick ≥ 3 bps (ALGO, ONE)
are the only ones where a filtered round trip can beat a 2 bps/side retail fee. Smaller ticks need fee tiers ≤ 0.

## Backtest rules
* Fill model: join at the back of the displayed queue after a latency (default 50 ms). Queue ahead shrinks only by
  trades at our price (cancellations assumed to come from *behind* us = conservative). Filled when cumulative traded
  volume at our price exceeds queue ahead, or a trade prints through our price.
* Fees charged per fill: scenarios 2.0 (VIP0), 1.0, 0.0, −0.5 bps (rebate).
* Mark-to-mid PnL; inventory capped; residual inventory valued at mid (+ taker exit cost reported separately).
