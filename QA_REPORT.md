# QA report: full quality check (Phase 6)

_2026-12-07 · data version in `src/data/meta.json` · automated checks re-run on every pull request._

## Verdict

**The app is complete and safe to show, but the data is not finished.** Infrastructure, validation and dashboard pass their gates. The research gate does **not**: 10 of 100 resorts are researched and none is complete. Everything unresearched shows "Unknown" / "Not yet researched" instead of guesses.

## Gate results

| Check | Target | Result | Status |
|---|---|---|---|
| Unit tests (pipeline, validator, freshness, Google matching, selection) | all pass | 34/34 | ✅ |
| UI + PWA tests, iPhone profile, also under the `/Hurghada_Resorts_v1/` base path | all pass | 20/20 | ✅ |
| Validator catches broken records | 100 % | 15/15 deliberately broken records rejected | ✅ |
| No horizontal scroll (list, filters, detail, about) | none | verified in tests | ✅ |
| Accessible names on buttons, links, inputs (list, filters, about, detail) | none missing | test passes | ✅ |
| First load, production build | ≤ 3 s on 4G | 1.0 s (9 Mbit/s, 170 ms) · 2.0 s (slow 4G 1.6 Mbit/s, 150 ms) | ✅ |
| Bundle | – | 762 kB JS (221 kB gzipped) | ℹ️ |
| Coverage P1 fields | ≥ 95 % | see below | ❌ |
| Upsides + downsides ≥ 3 each | ≥ 95 % of resorts | 4 of 100 | ❌ |
| Random audit of 10 resorts against a second source | ≥ 95 % agreement | **not done** | ❌ |
| Real iPhone test | pass | **not done** (needs your device) | ⏳ |
| Colour contrast, VoiceOver walk-through | no blockers | **not done** (only automated name check) | ⏳ |

## Coverage (from `COVERAGE.md`)

| Field | Filled | Verified (A/B) |
|---|---:|---:|
| Board | 30 % | 3 % |
| Price tier | 26 % | 0 % |
| Beach type | 26 % | 3 % |
| Guest type | 26 % | 6 % |
| Dining counts + all-inclusive | 9 % | 1 % |
| Upsides ≥ 3 / Downsides ≥ 3 | 6 % / 4 % | – |
| Year built | 3 % | 1 % |
| Last renovation | 0 % | 0 % |
| Tripadvisor / HolidayCheck | 0 % | 0 % |
| Google rating | 0 % until the workflow is run | – |
| Distances, stars | 100 %, 67 % | – |

## Findings

1. **Research is far from the P1 targets.** At ≈ 9k tokens per resort the remaining 90 resorts are a large effort; the tracker lists the method.
2. **Evidence is weak.** No level A values; most review points rest on one source. Both are visible in the app (badges, "1×").
3. **Search-only access:** Tripadvisor and HolidayCheck cannot be read, so their ratings are absent. Only Google (API) can fill the score.
4. **Google ratings are not persisted.** A normal merge republishes without them; re-run the workflow after merges until a storage decision is made.
5. **30-day Google expiry is an assumption.** Verify Google's terms and adjust `GOOGLE_MAX_AGE_DAYS`.
6. **Unit-level only** for the research second-source check: the pilot values were not independently re-researched.
7. **Language:** English only. German UI and an operator/legal notice are not included.
8. **Golden 5 City** could not be researched reliably (search returned other properties).
9. **Google key not available to the workflow.** Three manual refresh runs were executed. The OSM refresh works (it exposed and fixed two real problems: a pinned resort that fell out of the rules, and one re-drawn in OSM under a new id). Every run logged `GOOGLE_PLACES_API_KEY:` empty, so **no Google rating has been fetched yet**. The secret must be a *repository* Actions secret named exactly `GOOGLE_PLACES_API_KEY` (not an environment, Codespaces or Dependabot secret, and not a variable).

## Recommended next steps

1. Run **Actions → Pipeline → Run workflow → refresh_data** and review the Google match log.
2. Continue research batches by `overall_rank` (see `RESEARCH_TRACKER.md`), re-checking critical values against a different website.
3. Do the real-iPhone and VoiceOver checks.
4. Decide on legal notice, languages and Google/Tripadvisor terms before a public launch.
