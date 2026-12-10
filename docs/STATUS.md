# Project status — single source of truth

_As of 2026-12-10 · data version `2026-12-10.055efd` · supersedes `docs/archive/PLAN.md` and `docs/archive/QA_REPORT.md` (both describe the earlier 100-resort state)._
Update this file in the same chat as any change that moves a number below. Strategy, findings register and
targets: `docs/QUALITY_PLAN.md`. Full generated quality report: `docs/generated/DATA_QUALITY.md`.

## 1. Verdict

The **dashboard is production-grade**: every automated gate is green and the build is reproducible.
The **data is consistent and traceable but not yet complete or fully verified**: 0 integrity violations,
ratings near-complete, researched facts partial, 5 doubtful matches and 12 evidence-grading findings open.
Nothing missing is guessed; unknowns show as "Unknown" in the app.

## 2. Quality gates (measured 2026-12-08)

| Gate | Command | Result |
|---|---|---|
| Config (workflow + composite action YAML, JSON configs) | `npm run config:check` | ✅ 3 YAML + 3 JSON, 0 problems |
| Architecture guard (layer boundaries, colour tokens, contrast) | `npm run guard` | ✅ ok, 61 files |
| Lint | `npm run lint` | ✅ 0 errors · 1 warning (React Compiler skips the virtualiser hook, by design) |
| Documentation references | `npm run docs:check` | ✅ 0 broken references |
| Unit tests (pipeline, domain, scoring, data-quality rules) | `npm run test:unit` | ✅ 159 / 159 · 93.8 % lines, 88.6 % branches |
| UI + PWA tests (iPhone profile, Chromium) | `npx playwright test` | ✅ 80 / 80 |
| Data build + schema validation (33 / 33 fields required and documented) | `npm run data` | ✅ 135 resorts, 0 errors, 446 research warnings (see §5) |
| Data-quality hard rules (identity, referential, uniqueness, validity, lineage, reproducible score, catalogue) | `npm run dq` (also inside `npm run data`) | ✅ 0 violations |
| Reproducibility (generated files equal committed files) | `npm run check:drift` | ✅ no drift |
| Production build | `npm run build` | ✅ |
| Dependencies | `npm audit` | ✅ runtime 0 · ⚠️ 4 moderate in build tooling, accepted (QUALITY_PLAN Q-16) |
| Real iPhone + VoiceOver | manual | ⏳ not done |

## 3. Data KPIs

| Field | Coverage | Note |
|---|---:|---|
| Resorts (frozen ids `hrg-001`…`hrg-144`, gaps = removed) | 135 | unique ids and OSM refs enforced by the data-quality gate |
| Tripadvisor rating | 135 / 135 (100 %) | Terra API; full profile + sub-ratings stored |
| HolidayCheck rating | 126 / 135 (93 %) | scraped page detail; 9 have no listing with reviews |
| Google rating | 121 / 135 (90 %) | WS-1 done 2026-12-10 (34 calls). 14 without: 12 documented misses (different hotel, too far, or same place as a neighbour) + hrg-029, hrg-053 not re-checked (doubtful, WS-2) |
| Composite score | 133 / 135 | 2 excluded because all their platform matches are unverified |
| Platform agreement (Pearson r) | 0.75 – 0.79 | Tripadvisor–HolidayCheck 0.749 · Tripadvisor–Google 0.785 · HolidayCheck–Google 0.784 |
| Strong platform disagreements | 1 | hrg-054 Mirage Bay (HolidayCheck 2.4 / 6 vs Tripadvisor 3.7, Google 3.3) |
| Doubtful matches (excluded from score) | 7 | hrg-015, 029, 053, 127, 134 + Google for hrg-106 (single chalet), hrg-115 (real-estate listing) — `workflows/match_review.json` |
| Thin ratings (< 20 reviews on a platform) | 16 values, 14 resorts | no UI warning yet |
| Researched (facts / upsides / downsides) | 90 / 135 | 0 complete to rubric R4 |
| Verified facts (evidence level A/B) | low | e.g. board 20 / 135, dining 9 / 135 — see `docs/generated/COVERAGE.md` |
| Level-A facts failing the grading rule | 11 + 1 duplicate source | hrg-023, 033, 076 rest on a hotel-group homepage only: 11 of the 44 level-A facts in `docs/data/RESEARCH_TRACKER.md` do not meet the rubric |

## 4. Operational state

| Item | State |
|---|---|
| Tripadvisor budget | 217 / 300 calls used in the rolling 7 days; oldest call leaves the window 2026-12-14 19:51 UTC |
| Tripadvisor ledger | ✅ one copy (`workflows/ta_usage.json`); git merges concurrent copies as a union. The 12 calls on the retired branch `ta-ledger` are all on `main` (verified); Deploy deletes the branch |
| Google quota | daily ≈ 100 calls; 34 used on 2026-12-10 (WS-1); nothing outstanding |
| Data refresh | manual only, no schedules |
| Release | push to a `claude/*` branch → **Integrate** (gate, fast-forward `main`) → **Deploy** (gate, GitHub Pages, branch cleanup). No PRs, no manual merges (ADR-0014) |
| Integration token | ✅ `INTEGRATE_TOKEN` set — the Integrate run of 2026-12-08 22:00 UTC passed "Integration token present" and fast-forwarded main; Deploy ran green |
| API keys | Tripadvisor: Claude environment network secret ✅ · Google: ✅ environment variable `GOOGLE_MAPS_API_KEY` (network secret recommended) · old Actions secrets: ⏳ to delete |
| iOS app (WS-7) | ✅ 0.1.0 (137) released 2026-12-09 to the rolling GitHub release `ios-latest` (install: `ios/docs/RUNBOOK.md`); all iOS gates green; device check pending (owner). State: `ios/docs/STATUS.md` |
| Repository settings | ⚠️ secret scanning, push protection and Dependabot alerts are off (owner action, QUALITY_PLAN phase 1) |

## 5. Known risks and defects (ranked)

| # | Severity | Finding | Owner item |
|---|---|---|---|
| 1 | High | Terms of Google Places, Tripadvisor Terra and HolidayCheck on storing/showing ratings are **not checked**; the repo and its Actions logs are public. No LICENSE (OSM data is ODbL). | WS-6 |
| 2 | High | 11 level-A facts rest on a hotel-group homepage only (hrg-023, 033, 076); hrg-033 (adults 16+) is recorded with a kids club and aqua park. | WS-2 |
| 3 | Medium | Composite prior 0.72 sits below every platform mean (0.83–0.86): few-review resorts are penalised; 43 resorts would move ≥ 10 ranks if calibrated. | ADR-0013 (owner) → WS-4 |
| 4 | Medium | 7 doubtful matches; hrg-054 platform disagreement unexplained. | WS-2 |
| 5 | Medium | `exports/resorts_all_sources.{json,csv}` have **no generator**: not reproducible. | WS-5 |
| 6 | Medium | 45 resorts have no research; 0 records meet the completeness rubric. | WS-3 |
| 7 | Medium | 16 thin ratings rank without a warning. | WS-4 |
| 8 | Medium | Secret scanning and push protection off on a public repo. | owner |
| 9 | Low | 446 research warnings (358 single-source guest points, 73 thin guest points, 12 grading, 3 contradictions), untriaged. | WS-2 / WS-5 |
| 10 | Low | Legal notice (Impressum) missing; required before a public launch in Germany. | WS-6 |

Fixed on 2026-12-08 (restructuring): coverage report showed HolidayCheck 0 % instead of 93 % (it read a
legacy research field); docs consolidated; 38 MB of superseded mockups and non-reproducible generators
removed from the working tree (recoverable from commit `3572d7d`).

Fixed on 2026-12-08 (quality round, `docs/QUALITY_PLAN.md` §3): data-quality gate with 7 hard rules and a
generated scorecard, lineage manifest and data dictionary; data catalogue; schema closed and fully
documented; resort removal now cleans every side file (9 orphaned aliases migrated); evidence-grading rule;
golden tests for the composite score; config and docs-reference checks (an invalid pipeline YAML from the
restructuring commit was caught and fixed before any PR); toolchain pin, editor/line-ending policy, runbook
`docs/OPERATIONS.md`.

Changed on 2026-12-08 (ADR-0014): pull requests replaced by automated integration (Integrate → Deploy);
ratings fetches moved from Actions into chats (3 API workflows removed), which removes the Tripadvisor ledger
split at its root (former risk #1); Dependabot and PR template removed; Pages permissions scoped to the deploy job.
