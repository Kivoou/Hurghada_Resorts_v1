# QA report: full quality check (Phase 6)

_2026-12-07 · data version in `src/data/meta.json` · automated checks re-run on every pull request._

## Verdict

**The app is complete and safe to show, but the data is broad and shallow.** Infrastructure, validation and dashboard pass their gates. The research gate does **not**: 93 of 100 resorts have research records, but none is complete, 69 % of recorded facts are level C (single source, unconfirmed) and 94 % of guest points rest on one source. Second-source checks found **no contradictions** (agent audit: 13 of 36 facts agree; bulk search-text check: 2 of 245 agree, 243 unclear) but confirmed little. Everything missing shows "Unknown" / "Not yet researched" instead of guesses.

## Gate results

| Check | Target | Result | Status |
|---|---|---|---|
| Unit tests (pipeline, validator, freshness, Google matching, selection) | all pass | 50/50 | ✅ |
| UI + PWA tests, iPhone profile, also under the `/Hurghada_Resorts_v1/` base path | all pass | 20/20 | ✅ |
| Validator catches broken records | 100 % | 15/15 deliberately broken records rejected | ✅ |
| No horizontal scroll (list, filters, detail, about) | none | verified in tests | ✅ |
| Accessible names on buttons, links, inputs (list, filters, about, detail) | none missing | test passes | ✅ |
| First load, production build | ≤ 3 s on 4G | 1.0 s (9 Mbit/s, 170 ms) · 2.0 s (slow 4G 1.6 Mbit/s, 150 ms) | ✅ |
| Bundle | – | 762 kB JS (221 kB gzipped) | ℹ️ |
| Coverage P1 fields | ≥ 95 % | see below | ❌ |
| Upsides + downsides ≥ 3 each | ≥ 95 % of resorts | 25 of 100 | ❌ |
| Audit of 10 resorts against other providers (36 facts) | ≥ 95 % agreement | 13 agree · 0 disagree · 23 unclear (no independent source found); no contradictions, target not demonstrable | ⚠️ |
| Real iPhone test | pass | **not done** (needs your device) | ⏳ |
| Colour contrast, VoiceOver walk-through | no blockers | **not done** (only automated name check) | ⏳ |

## Coverage (from `COVERAGE.md`, 93 of 100 researched)

| Field | Filled | Verified (A/B) |
|---|---:|---:|
| Board | 62 % | 12 % |
| Price tier | 76 % (estimated from stars) | 0 % |
| Beach type | 28 % | 3 % |
| Guest type | 27 % | 6 % |
| Dining counts + all-inclusive | 65 % | 5 % |
| Upsides ≥ 3 / Downsides ≥ 3 | 54 % / 31 % | – |
| Year built | 14 % | 2 % |
| Last renovation | 7 % | 0 % |
| Rooms / Kids' club / Aqua park | 66 % / 38 % / 33 % | – |
| Tripadvisor / HolidayCheck | 0 % | 0 % |
| Google rating | 0 % (key works; to be fetched after the quota reset) | – |
| Distances, stars | 100 %, 67 % | – |

## Findings

1. **Research is wide but shallow.** 93 of 100 resorts have records, mostly from one or two searches each. Of 367 facts, 254 are level C (single source), 56 level B, 13 conflicts and **44 level A (read on the hotel's own page, 11 resorts)**.
2. **Evidence is weak.** Only 44 level-A facts (11 resorts); most review points rest on one source. Both are visible in the app (badges, "1×").
3. **Search-only access:** Tripadvisor and HolidayCheck cannot be read, so their ratings are absent. Only Google (API) can fill the score.
4. **Google results are now saved, not re-fetched.** Checked resorts (match or no match) are skipped on later runs; only the workflow's `recheck` input asks Google again. The refresh run keeps `ratings.json` as an artifact, which has to be committed. Open question: Google's terms on keeping ratings (the app still hides them after 30 days).
5. **Google display limit lifted** at the owner's request: ratings stay visible with their fetch date. Whether Google's terms allow keeping ratings and review counts this long is **not verified** and is the owner's risk.
6. **Unit-level only** for the research second-source check: the pilot values were not independently re-researched.
7. **Language:** English only. German UI and an operator/legal notice are not included.
8. **Golden 5 City** could not be researched reliably (search returned other properties).
9. **Google key not available to the workflow.** Three manual refresh runs were executed. The OSM refresh works (it exposed and fixed two real problems: a pinned resort that fell out of the rules, and one re-drawn in OSM under a new id). Every run logged `GOOGLE_PLACES_API_KEY:` empty, so **no Google rating has been fetched yet**. The secret must be a *repository* Actions secret named exactly `GOOGLE_PLACES_API_KEY` (not an environment, Codespaces or Dependabot secret, and not a variable).

## Recommended next steps

1. Run **Actions → Pipeline → Run workflow → refresh_data** and review the Google match log.
2. Continue research batches by `overall_rank` (see `RESEARCH_TRACKER.md`), re-checking critical values against a different website.
3. Do the real-iPhone and VoiceOver checks.
4. Decide on legal notice, languages and Google/Tripadvisor terms before a public launch.
10. **Google quota.** The key now works (test returned HTTP 200) and the first fetch matched 80 of 100 resorts, but it exposed matching faults (a spa matched to a hotel, one place given to two resorts, 8+ false rejections). The matching rule was fixed (lodging type, same-name up to 600 m, one place per resort), but the corrected run failed with HTTP 429 *daily quota exceeded*, so the corrected matching has not yet run against real Google data and the live site shows no Google ratings. Raise the daily Text Search quota (≥ 300) or wait for the reset, then re-run the refresh.
11. **Second-source audit (10 resorts, 36 facts):** 13 agree, 0 disagree, 23 unclear. The other ~80 resorts were not re-checked.
12. **Seven resorts remain unresearched** (names mixed with neighbours); a Nefertiti record based on an inferred name link was removed.
13. **Price tier is an estimate** from OSM stars (level E, "Estimate"), not a researched value.
14. **Official pages are rarely readable:** of 100 resorts, 11 gave facts from their own site (49 had no site found, 19 blocked automated reading, 19 pages were rejected as not clearly this hotel). Whole-site reading is a low-yield method here.
15. **Bulk second-source check has low power:** search-result text rarely states counts or facilities for one hotel (243 of 245 facts unclear). No disagreement was found anywhere, which is reassuring but not proof.
