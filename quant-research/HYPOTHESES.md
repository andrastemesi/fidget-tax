# Pre-registered hypotheses

Written before looking at results. Universe: ~30 large-cap coins listed on both Coinbase (USD) and
Binance (USDT), hourly, Oct 2024 – Oct 2026. In-sample (IS) = before 2026-01-01; out-of-sample (OOS) = 2026.
All signals are known at the close of hour t; trades execute at the close of t+1 (1-bar lag); fees are charged.

## H1 — Idiosyncratic Venue Premium (IVP) — primary
`prem_i = log(CoinbaseUSD_i) − log(BinanceUSDT_i × USDTUSD)`.
The cross-sectional median of `prem` absorbs the USDT basis and market-wide "US bid" (the well-known
Coinbase premium). The residual `ivp_i = prem_i − median_j(prem_j)` is a *coin-specific* imbalance
between US-onshore and offshore order flow.

* **H1a (flow/information):** US flow in a specific coin (new ETF/ETP news, US-only listings, US
  retail rotation) is informed or persistent → high `ivp` predicts *positive* relative returns.
* **H1b (liquidity noise):** `ivp` is a transient inventory/liquidity imbalance → no predictive power for
  the price, or *negative* (reversal) on the venue that is dislocated.

Kill criterion: |mean rank IC| < 0.01 at all horizons in IS, or the signal fails to survive fees in IS.

## H2 — Premium *shock* (Δ IVP) with volume confirmation
A sudden jump in `ivp` matters more than its level, and it matters more when Coinbase volume share in that
coin is abnormally high (real flow, not a stale quote).

## H3 — Taker-imbalance divergence
Binance gives the taker-buy volume. When the offshore takers are net *selling* a coin while US
venue price is rich (high `ivp`), one side is wrong. Hypothesis: offshore taker flow is noisier
(retail leverage) → side with the US.

## Discipline
* Iterate only on IS. Every variant tried is logged in `results/LOG.md`, including failures.
* Look at OOS once per finalist. Report the number of variants tried (multiple testing).
