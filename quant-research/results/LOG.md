# Research log (chronological, including failures)

| Exp | What | Configs | Key result | Decision |
|---|---|---|---|---|
| 1 | H1/H2 IVP level, z-score, EMA, Δ1h, Δ6h vs Binance & Coinbase fwd returns | 10 | Level/EMA IC 0.005–0.018, rising w/ horizon; Δ ≈ 0 | H2 rejected; pursue slow H1 |
| 2 | EMA half-lives 6/24/72/168, momentum-neutral, quintile perp backtests hold 24/72 | 10 | Best IC ema24 (0.022, t3.2); net Sharpe 0.6–1.4; unstable across holds | Robustness check |
| 3 | Static vs dynamic premium, rebalance-phase, quarterly, LOO coin | 4 | Static premium IC 0; dynamic IC 0.027 (t3.8); PnL concentrated in Q4-25; cost drag 55%/yr | Lower turnover |
| 4 | PnL concentration, stress-conditional IC | 1 | IC stable across vol regimes; net PnL from few days (Nov-24, Nov-25) | Information real, monetization weak |
| 5 | Continuous weights + partial adjustment (speed 0.02/0.05/0.1, 5/10 bps) | 12 | Net Sharpe IS 1.6–2.3 at slow speed | Candidate F1 |
| 6 | H3 taker imbalance, divergence, Coinbase volume share | 6 | Fade-taker IC 0.015; divergence IC 0.025 (t4.0); cb share no IC | Candidate F2 |
| 7 | F1/F2 implementation grid | 12 | F2 net Sharpe ≤ 1.0 (turnover) | Freeze F1 (s=0.02,0.05), F2 (s=0.05) |
| 8 | **ONE-SHOT OOS 2026** (+ lag-2 stress) | 12 | **F1 net −1.5 / gross −0.5; F2 net −2.7** | **H1 fails OOS** |
| diag | Monthly IC decay (post-hoc, not for selection) | — | ivp IC ~+0.02 IS → ~−0.005 2026; premium dispersion ↑60% | Decay, not luck (~2.3σ) |
| 9 | H4 session-handoff ICs (4 sessions × 3 horizons) | 12 | All sessions revert; Asia strongest IS (−0.047, t−4); US does not continue | Partially supported, generic |
| 10 | H4 daily rebalanced books (2026 already seen → walk-forward only, contaminated) | 8 | Net Sharpe negative in IS and 2026 | Rejected |

Total ≈ 87 configurations evaluated. No strategy passes.
