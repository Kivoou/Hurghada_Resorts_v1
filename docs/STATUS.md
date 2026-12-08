# Project status — single source of truth

_As of 2026-12-08 · data version `2026-12-08.14c565` · supersedes `docs/archive/PLAN.md` and `docs/archive/QA_REPORT.md` (both describe the earlier 100-resort state)._
Update this file in the same PR as any change that moves a number below.

## 1. Verdict

The **dashboard is production-grade**: every automated gate is green and the build is reproducible.
The **data is broad but shallow**: ratings are near-complete, researched facts are not. Nothing missing is
guessed; unknowns show as "Unknown" in the app.

## 2. Quality gates (measured 2026-12-08)

| Gate | Command | Result |
|---|---|---|
| Architecture guard (layer boundaries, colour tokens, contrast) | `npm run guard` | ✅ ok, 61 files |
| Lint | `npm run lint` | ✅ 0 errors · 2 warnings (React Compiler skips the virtualiser hook; one unused parameter in `scrape_holidaycheck.mjs`) |
| Unit tests (pipeline + domain) | `npm run test:unit` | ✅ 138 / 138 |
| UI + PWA tests (iPhone profile, Chromium) | `npx playwright test` | ✅ 80 / 80 |
| Data build + schema validation | `npm run data` | ✅ 135 resorts, 0 errors, 434 warnings (see §5) |
| Reproducibility (generated files equal committed files) | `npm run check:drift` | ✅ no drift |
| Production build | `npm run build` | ✅ |
| Real iPhone + VoiceOver | manual | ⏳ not done |

## 3. Data KPIs

| Field | Coverage | Note |
|---|---:|---|
| Resorts (frozen ids `hrg-001`…`hrg-144`, gaps = removed) | 135 | unique ids and OSM refs enforced by the build |
| Tripadvisor rating | 135 / 135 (100 %) | Terra API; full profile + sub-ratings stored |
| HolidayCheck rating | 126 / 135 (93 %) | scraped page detail; 9 have no listing with reviews |
| Google rating | 91 / 135 (67 %) | 30 never fetched (quota), 14 rejected (several are renames) |
| Composite score | 132 / 135 | 3 excluded because all their platform matches are unverified |
| Doubtful matches (excluded from score) | 5 | hrg-015, 029, 053, 127, 134 — `workflows/match_review.json` |
| Thin ratings (< 20 reviews on a platform) | 14 | no UI warning yet |
| Researched (facts / upsides / downsides) | 90 / 135 | 0 complete to rubric R4 |
| Verified facts (evidence level A/B) | low | e.g. board 20 / 135, dining 9 / 135 — see `docs/generated/COVERAGE.md` |

## 4. Operational state

| Item | State |
|---|---|
| Tripadvisor budget | 217 / 300 calls used in the rolling 7 days; oldest call leaves the window 2026-12-14 19:51 UTC |
| Tripadvisor ledger copies | ⚠️ `main` holds 217 calls, branch `ta-ledger` holds 12. Fixed in code (Actions now **merge** both); the branch heals on the next Actions run or by a manual merge (BACKLOG WS-5) |
| Google quota | daily ≈ 100 calls; 44 resorts outstanding (≈ 44 calls) |
| Data refresh | manual only, no schedules |
| Deploy | merge to `main` → Pipeline → GitHub Pages |

## 5. Known risks and defects (ranked)

| # | Severity | Finding | Owner item |
|---|---|---|---|
| 1 | High | Tripadvisor ledger split across `main` and `ta-ledger` could have let an Actions run overspend the paid cap by up to 205 calls. **Code fixed 2026-12-08**; branch copy still stale until next run. | WS-5 |
| 2 | High | Terms of Google Places, Tripadvisor Terra and HolidayCheck on storing/showing ratings are **not checked**; the repo and its Actions logs are public. | WS-6 |
| 3 | Medium | `exports/resorts_all_sources.{json,csv}` have **no generator** in the repo: not reproducible, will go stale on the next data change. | WS-5 |
| 4 | Medium | 45 resorts have no research; 0 records meet the completeness rubric. | WS-3 |
| 5 | Medium | 14 thin ratings rank without a warning. | WS-4 |
| 6 | Low | 434 validator warnings, untriaged. | WS-5 |
| 7 | Low | Legal notice (Impressum) missing; required before a public launch in Germany. | WS-6 |

Fixed on 2026-12-08 (restructuring): coverage report showed HolidayCheck 0 % instead of 93 % (it read a
legacy research field); docs consolidated; 38 MB of superseded mockups and non-reproducible generators
removed from the working tree (recoverable from commit `3572d7d`).
