# Research tracker

Generated numbers live in `docs/generated/COVERAGE.md`. This file is the human log.

## Batches

| Batch | Date | Resorts | Notes |
|---|---|---|---|
| 01 pilot | 2026-12-07 | Fort Arabesque, Casa Cook El Gouna, Robinson Club Soma Bay, Mirage Bay Resort & Aqua Park, Pickalbatros Citadel Resort | Measured ≈ 9k tokens per resort (2 searches each) |
| 02 | 2026-12-07 | Hurghada Long Beach Resort, Desert Rose Resort, Jaz Aquamarine, Albatros Makadi Resort, Tropitel Sahl Hasheesh | 1 combined search each |

| 03 a–i | 2026-12-07 | 79 more resorts, in nine parallel groups of ten (one agent each, 1–2 searches per resort) | Four agents (A, E, H, I) hit a usage limit but had already saved their records; their files were validated and completed by hand (two conflict records got their `alt` values). No second-source re-check was done on batch 03 |

## Not researched (7)

Selena Bay Beach Resort, Nefertiti Aqua Park Beach Resort, Shedwan Golden Beach Hotel, Zahbia Beach Resort, Old Vic Village Hotel, The Grand Hotel, Golden 5 City.
A second attempt (batch 04) found nothing safe for them: results mix each hotel with differently named neighbours or sister properties, or return no listing at all (Old Vic Village). A Nefertiti record was written from "Bella Rose Nefertiti" listings but **removed**: the name link was inferred, not shown. These need a source that ties the hotel to its address (e.g. a Google Place check after the quota resets, or the hotel's own page).

## Batch 04 (skipped resorts) and second-source audit

- Batch 04 recorded 4 of the 11 skipped resorts: Gravity Hotel & Aqua Park (aqua park only; formerly Samra Bay), The Makadi Palace (separate hotel from Family Star per Red Sea Hotels), Makadi Palace Family Star (board and aqua park; name match slightly loose), Jaz Soma Bay (listed as JAZ Soma Beach, formerly Solymar).
- **Second-source audit** of 10 resorts, 36 facts (board, dining, kids' club, aqua park, minimum age, rooms), re-searched at providers other than the original: **13 agree, 0 disagree, 23 unclear.** "Unclear" mostly means only Expedia-family pages turned up. 8 agreeing facts were upgraded from level C to B. Two board agreements (Sunny Days, Arabella Azur) rest on page titles only.
- The audit found no contradiction, but it also could not confirm most facts, so it does not demonstrate the 95 % agreement target.
- Price tier is now **estimated from OSM stars** (3★→€, 4★→€€, 5★→€€€) for resorts without a sourced value: level E, shown as "Estimate".

## Quality of batch 03 (measured)

- (Batch 03 snapshot) 334 facts: 276 level C, 47 level B, 11 conflicts, none level A. See the update below.
- 370 guest points: **347 rest on a single source.** Only 24 resorts have ≥ 3 upsides **and** ≥ 3 downsides.
- A sample of 36 source URLs: 16 loaded, 17 blocked or rate-limited by the sites, 2 unreachable (an easyJet page and a reviewcentre page; probably changed or blocked, not confirmed), none checked against the claim text.
- Group B assumed *Sunny Days Mirette* = *Sunny Days Mirette Family Resort* (Hotels.com / Thomas Cook naming); noted on the record.
- Price tier was left empty by the agents (26 of 100 filled from earlier curated tags).

## Skipped on purpose

- **Golden 5 City:** search returned other Golden 5 / Calimera properties; nothing recorded rather than risk the wrong hotel. Needs a search by the official name or Google Place ID.

## Known gaps in the research method

- HolidayCheck blocks automated access: its ratings are entered manually (`holidaycheck_manual.json`). Google and Tripadvisor ratings come from their APIs (manual workflow run; Tripadvisor needs the `TRIPADVISOR_API_KEY` secret).
- Hotel pages were seen through search summaries only, except for the 11 resorts read directly (see the update below).
- Renovation years were found for none of the 10 resorts.
- Review points mostly rest on one source each.

## How to continue (next batch)

1. Pick the next resorts by `overall_rank` in `docs/generated/SELECTION.md`.
2. Per resort: one search for facts (dining, rooms, year, kids club, aqua park) and one for guest reviews; prefer the hotel's own page and tour operators.
3. Add a record to `workflows/research/batch-NN.json` (format in `docs/data/RUBRICS.md`), run `npm run research:check`, then `npm run data`.
4. Re-check ≈ 30 % of critical values against a *different* website before merging.

## Update: official pages and bulk second-source check

**Official pages** (`npm run official`, then `node workflows/apply_official.mjs`): for each resort the tool finds the hotel's own website (known URL, search, or a chain site's resort page), reads up to four pages and keeps only unambiguous numbers and keywords. Safeguards: aggregators and tour operators excluded, the resort's longest name word must match the URL (or the page text must name the hotel in the region), menus and footers are stripped, chain-wide or stray counts are ignored, and a page may not flip a recorded "no" to "yes" (it becomes a conflict).
- Result over 100 resorts: **11 with facts**, 49 no official site found, 19 blocked, 19 rejected as not clearly this hotel, 2 errors.
- Applied: 46 existing facts confirmed, 25 added, 1–2 values overridden (noted on the fact). **44 facts are now level A.** Citadel is Ultra All Inclusive per its own page.

**Bulk second-source check** (`npm run second-source`, then `node workflows/apply_audit.mjs`): re-checks rooms, dining counts, kids' club, aqua park and board of every researched resort against search-result text from other providers. **245 facts: 2 agree, 0 disagree, 243 unclear.** Low power by design (conservative), no contradictions.

**Labels:** level C now reads "Single source", level E "Estimate" (rule-derived price tier only).

**Overall now (367 facts):** A 44 · B 56 · C 254 · X 13. Share verified (A/B): 27 %.

