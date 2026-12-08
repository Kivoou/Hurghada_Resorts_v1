# Data inventory and recommendation

_As of 2026-12-08, after merging `claude/loving-gauss-p53ty3`: 135 resorts._

## 0. What was checked

| Source | What it holds |
|---|---|
| `src/data/resorts_master.json` | Build output the app reads (135 resorts) |
| `workflows/ratings.json` | Google + Tripadvisor API results, including the **full Tripadvisor profile** |
| `workflows/holidaycheck_manual.json`, `holidaycheck_scraped.json` | HolidayCheck page details (126) |
| `exports/resorts_all_sources.json` / `.csv` | All three platforms per resort |
| `workflows/research/*.json` (13 batches) | Researched facts, guest upsides / downsides (90 resorts) |
| `workflows/osm/hotels.json` | 352 OSM hotel objects with their tags |
| `workflows/curated_tags.json` | Older hand-curated tags (50) |
| Other cloud sessions | "Missing Tripadvisor ratings analysis", "Holidaycheck ratings collection", "TripAdvisor resort scraper setup", "Token efficiency analysis" |
| Claude artifact "Red Sea Couples Audit 2026/27" | 62 resorts with editorial sub-scores and €/night prices |

## 1. Missed so far, although already collected

| # | Data | Coverage | Where | Value |
|---|---|---|---|---|
| 1 | **Tripadvisor sub-ratings**: cleanliness, value, sleep quality, rooms, location, service | 134 / 135 | `ratings.json` → `ta.profile.traveler_ratings.subratings` | **Crucial**: cleanliness and value exist nowhere else |
| 2 | **Tripadvisor review spread** (1–5 star counts) | 135 | `…traveler_ratings.breakdowns` | **Crucial**: the share of 1–2 star reviews reveals polarised resorts that an average hides |
| 3 | **Review-count caveat**: 14 resorts have < 20 reviews on at least one platform (e.g. hrg-064 Tripadvisor 2, hrg-106 HolidayCheck 1) | 14 | counts in master | **Crucial**: the score shrinks thin ratings, but the UI does not warn |
| 4 | **Doubtful platform matches**: hrg-053, 015, 029, 127, 134 | 5 | other session's report | **Crucial**: a wrong match corrupts the score |
| 5 | **HolidayCheck tags as facts.** When a tag is present, research agrees **81 of 83 times (98 %)**. When it is absent, research says "yes" 49 times. | 115 | `hc_detail.tag_codes` | Helpful as **positive-only** evidence (level C) |
| 6 | **Two fact conflicts** revealed by tags: aqua park at hrg-044 Titanic Royal and hrg-081 Jaz Makadi Oasis (research says no, the tag says yes) | 2 | tags vs research | Fix: re-check |
| 7 | **Official website / e-mail / phone** from Tripadvisor | 120 / 113 / 131 | `ta.profile.urls.official` etc. | Helpful: the website link exists for only 29 resorts today |
| 8 | **Room counts in Tripadvisor descriptions** | 18 | `ta.profile.descriptions` | Helpful as a **second source**: it already shows 3 conflicts (hrg-001: 100 vs 129, hrg-099: 236 vs 190, hrg-077: parse unclear) |
| 9 | **OSM tags**: `rooms` 21, `wheelchair` 18, `internet_access` 42 | small | `workflows/osm/hotels.json` | Minor: an extra source for rooms only |
| 10 | Google: 44 resorts open (30 waiting for the daily quota, 14 rejected, several of them renamed resorts) | 44 | other session | **Crucial for completeness**: re-run (≈ 44 calls) |

## 2. Recommendation

### Include, crucial

| What | How it appears | Effort |
|---|---|---|
| Tripadvisor sub-ratings (cleanliness, value, sleep) | Category matrix in the Ratings tab (already in mockup E2+); filter "Clean" / "Good value" | Small: add them to the build output |
| Review spread / % of 1–2 star reviews | Ratings tab; a "polarising" flag when 1–2 star reviews are ≥ 15 % | Small |
| HolidayCheck aspects, traveller split, recommend % | Ratings + Fit tabs (mockup E2+) | Done in the data; UI pending |
| "Few reviews" marker for counts < 20 | A small label next to the platform value in the score stub | Small |
| Match status for the 5 doubtful matches | "Match unverified": excluded from the score until checked | Small, plus a manual check |
| Google re-run for 44 resorts | Fills the third score source | One workflow run (needs your go-ahead: uses API quota) |

### Include, helpful

| What | Why | Note |
|---|---|---|
| HolidayCheck tags → 6 features (house reef, sandy beach, private beach, entertainment, quiet, step-free) | Fills the beach and atmosphere gap for ~110 resorts | Positive-only; show "not listed", never "no" |
| Official website link from Tripadvisor | Users want to check the source | Only `urls.official`; no phone or e-mail |
| Award badge (HolidayCheck, 5 resorts) | Trust signal, cheap | |
| Room counts from Tripadvisor descriptions / OSM | Second source for the audit; settles 3 conflicts | Audit input, not displayed directly |

### Do not include

| What | Reason |
|---|---|
| HolidayCheck audiences ("Wintersport", "Business") and languages | Generic platform labels, no decision value |
| Phone, e-mail, address, opening hours | Contact clutter; the map link covers location |
| Photo counts | Number without value; photos themselves need licensing |
| Couples Audit sub-scores and €/night | The artifact itself calls them editorial estimates; only 62 resorts, a different set (includes Marsa Alam). At most a hint for future price research, never displayed |
| Older `curated_tags.json` where research or tags exist | Superseded; keep only as a fallback |

## 3. Still not collected anywhere

| Priority | Gap | Note |
|---|---|---|
| 1 | **Research for 45 of 135 resorts** (no meal plan, rooms, dining, Top/Flop) | The largest gap after the merge: one in three resorts |
| 1 | **Price per night** (tier for 100 / 135, no € values) | Biggest decision factor |
| 2 | Review recency (last 12 months) | Detects decline or renovation |
| 2 | Year built / renovated (14 / 7) | "Dated rooms" is the top complaint |
| 3 | Sea entry (jetty, reef plate), heated pool, all-inclusive drinks | Next research batch |
| 3 | Wind shelter | Derivable from OSM coastline |
