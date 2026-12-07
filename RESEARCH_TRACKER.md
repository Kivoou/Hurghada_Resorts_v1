# Research tracker

Generated numbers live in `COVERAGE.md`. This file is the human log.

## Batches

| Batch | Date | Resorts | Notes |
|---|---|---|---|
| 01 pilot | 2026-12-07 | Fort Arabesque, Casa Cook El Gouna, Robinson Club Soma Bay, Mirage Bay Resort & Aqua Park, Pickalbatros Citadel Resort | Measured ≈ 9k tokens per resort (2 searches each) |
| 02 | 2026-12-07 | Hurghada Long Beach Resort, Desert Rose Resort, Jaz Aquamarine, Albatros Makadi Resort, Tropitel Sahl Hasheesh | 1 combined search each |

| 03 a–i | 2026-12-07 | 79 more resorts, in nine parallel groups of ten (one agent each, 1–2 searches per resort) | Four agents (A, E, H, I) hit a usage limit but had already saved their records; their files were validated and completed by hand (two conflict records got their `alt` values). No second-source re-check was done on batch 03 |

## Not researched (11)

Selena Bay Beach Resort, Nefertiti Aqua Park Beach Resort, Shedwan Golden Beach Hotel, Zahbia Beach Resort, Old Vic Village Hotel, The Grand Hotel, Gravity Hotel & Aqua Park, Golden 5 City, The Makadi Palace, Makadi Palace Family Star, Jaz Soma Bay.
Reason in each case: search results mixed the hotel with sister or similarly named properties, or returned nothing for it. These need a search by exact official name or a Google Place check.

## Quality of batch 03 (measured)

- 334 facts recorded in total: **276 level C (estimate), 47 level B, 11 conflicts (X), none level A.**
- 370 guest points: **347 rest on a single source.** Only 24 resorts have ≥ 3 upsides **and** ≥ 3 downsides.
- A sample of 36 source URLs: 16 loaded, 17 blocked or rate-limited by the sites, 2 unreachable (an easyJet page and a reviewcentre page; probably changed or blocked, not confirmed), none checked against the claim text.
- Group B assumed *Sunny Days Mirette* = *Sunny Days Mirette Family Resort* (Hotels.com / Thomas Cook naming); noted on the record.
- Price tier was left empty by the agents (26 of 100 filled from earlier curated tags).

## Skipped on purpose

- **Golden 5 City:** search returned other Golden 5 / Calimera properties; nothing recorded rather than risk the wrong hotel. Needs a search by the official name or Google Place ID.

## Known gaps in the research method

- Tripadvisor and HolidayCheck block automated access: their ratings are not collected. Google ratings come from the API (manual workflow run).
- Hotel pages were seen through search summaries only, so no value is level A.
- Renovation years were found for none of the 10 resorts.
- Review points mostly rest on one source each.

## How to continue (next batch)

1. Pick the next resorts by `overall_rank` in `SELECTION.md`.
2. Per resort: one search for facts (dining, rooms, year, kids club, aqua park) and one for guest reviews; prefer the hotel's own page and tour operators.
3. Add a record to `workflows/research/batch-NN.json` (format in `RUBRICS.md`), run `npm run research:check`, then `npm run data`.
4. Re-check ≈ 30 % of critical values against a *different* website before merging.
