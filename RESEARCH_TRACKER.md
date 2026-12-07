# Research tracker

Generated numbers live in `COVERAGE.md`. This file is the human log.

## Batches

| Batch | Date | Resorts | Notes |
|---|---|---|---|
| 01 pilot | 2026-12-07 | Fort Arabesque, Casa Cook El Gouna, Robinson Club Soma Bay, Mirage Bay Resort & Aqua Park, Pickalbatros Citadel Resort | Measured ≈ 9k tokens per resort (2 searches each) |
| 02 | 2026-12-07 | Hurghada Long Beach Resort, Desert Rose Resort, Jaz Aquamarine, Albatros Makadi Resort, Tropitel Sahl Hasheesh | 1 combined search each |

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
