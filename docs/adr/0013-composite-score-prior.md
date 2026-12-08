# ADR-0013 — Calibrate the prior of the composite score

**Status:** proposed (2026-12-08) · needs the owner's decision · no code changed

## Context
`src/scoring.js` shrinks each platform rating towards a prior (`PRIOR_MEAN = 0.72`, `PRIOR_WEIGHT = 250`
pseudo-reviews), then blends platforms by log review volume. Measured on data version `2026-12-08.14c565`:

| Measure | Value |
|---|---|
| Mean normalised rating, per platform | Tripadvisor 0.832 · HolidayCheck 0.827 · Google 0.862 |
| Review-weighted mean, all platforms | 0.891 |
| Prior in use | **0.72**, about 0.11 below the data |

A prior below the data pulls every resort with few reviews **down**: being small is penalised. Ranking impact
of `PRIOR_MEAN = 0.85` (reproduced independently; current scores reproduced with 0 mismatches):

| | |
|---|---|
| Mean absolute rank shift | 8.2 of 132 |
| Resorts moving ≥ 10 ranks | 43 |
| Top 10 | one swap (hrg-081 out, hrg-072 in) |
| Largest rises | Xanadu Makadi Bay 80 → 44 (TA 4.8, HC 5.7, Google 4.8; 65–360 reviews) · Ananea 70 → 42 |
| Side effect | resorts with almost no evidence also rise (Casablanca Beach, 1 review, HC 1.0: 118 → 86) |

## Options
1. **Keep 0.72** — conservative: "unknown = mediocre". Penalises strong small resorts.
2. **Empirical prior (≈ 0.85)**, computed from the data at build time — unbiased for typical resorts; needs a
   floor so near-zero-evidence resorts do not rise (e.g. exclude platform values with < 20 reviews from the score,
   which is BACKLOG WS-4's minimum-count rule).
3. **Empirical prior per platform** — most precise, more moving parts.

## Recommendation
Option 2 together with WS-4's minimum review count: the two changes address the two failure modes
(bias against small resorts; noise from near-empty samples). Golden values in `src/scoring.test.mjs` change
with it, which is the intended review point.
