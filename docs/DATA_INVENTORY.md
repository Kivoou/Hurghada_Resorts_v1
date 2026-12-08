# Data inventory: what is collected, what the app uses, what is missing

_As of 2026-12-08. Sources:_
- _`main`: `src/data/resorts_master.json`, 100 resorts._
- _Branch `claude/loving-gauss-p53ty3`, not merged: `workflows/holidaycheck_scraped.json` and `exports/resorts_all_sources.json`, 135 resorts._

## 1. Already collected, but not yet in the app

Everything below exists on `claude/loving-gauss-p53ty3` (22 commits ahead of `main`).
The app on `main` uses only the overall rating and review count per platform.

| Source | Field | Coverage | Value for the user |
|---|---|---|---|
| HolidayCheck | Six aspect scores: hotel, room, service, location, food, sport & leisure (1–6) | 126 / 135 | **High**: shows *where* a resort is strong or weak |
| HolidayCheck | By traveller type: couples, families, friends, solo (score, count, recommend %) | 122–124 / 135 | **High**: answers "is it good *for us*?" |
| HolidayCheck | Recommend % | 126 / 135 | **High**: a simpler signal than 5.6 / 6 |
| HolidayCheck | Award (year) | 5 | Medium: a trust badge |
| HolidayCheck | Tag codes (149 distinct) | 115 | **High**: fills fact gaps, see §2 |
| HolidayCheck | Audiences, languages, photo count, address, page URL | 114–126 | Low to medium: the URL is needed as the source link |
| Tripadvisor | Six sub-ratings: sleep quality, rooms, cleanliness, value, location, service (1–5) | 134 / 135 | **High**: Cleanliness and Value are not covered by HolidayCheck |
| Tripadvisor | Rating histogram (1–5 stars) | 135 | Medium: shows how polarised reviews are |
| Tripadvisor | Rating, count, official URL, description | 135 | High: completes the score |
| Google | Rating, count, Maps URL, website | 91 / 135 (30 waiting on quota, 14 rejected) | High: the third score source |

## 2. Gaps that HolidayCheck tags can fill now

Mark these as evidence level **C, single source**.

| Fact | On `main` now | From HolidayCheck tags |
|---|---|---|
| Beach type: sandy beach / sandy bay / private beach | 28 tags, 3 researched facts | `SANDY_BEACH` 46, `SANDY_BAY` 20, `PRIVATE_BEACH` 59 |
| House reef / snorkelling | not captured | `HOUSE_REEF` 63, `REEF` 81, `SNORKELING` 108 |
| Aqua park | 38 | `WATERPARK` 51 |
| Adults-only | 3 (`min_age`) | `ADULTS_ONLY` 12 |
| Entertainment level (lively vs quiet) | not captured | `ANIMATION` 96, `EVENING_PROGRAM` 76, `NIGHTLIFE` 54, `DISCO` 23, `QUIET_ATMOSPHERE` 16 |
| Accessibility | not captured | `FINGERPRINT_BARRIER_FREE` 58, `DISABILITY_ACCESS` 19 |
| Kids facilities | 41 kids clubs | `CHILDRENS_POOL` 30, `MINI_DISCO` 46, `DAYCARE` 18 |

> A tag means at least one HolidayCheck source says yes. A missing tag does **not** mean no, so show it as "not listed", never as "No".

## 3. Significant information not captured anywhere

| # | Gap | Why it matters | Possible source |
|---|---|---|---|
| 1 | **Nightly price per season**: only a price tier exists, for 76 / 100 resorts | The biggest single decision factor; € signs cannot be compared | Manual sample: 1 week, 2 adults, all-inclusive, for two fixed dates |
| 2 | **Review recency / trend**: last 12 months vs all-time | Renovations and management changes hide behind old reviews | HolidayCheck page (reviews by date), Tripadvisor reviews endpoint |
| 3 | **Year built / last renovation**: 14 / 7 resorts | "Dated rooms" is the most common complaint at Hurghada resorts | Official pages, HolidayCheck facts |
| 4 | **Sea entry**: jetty or pontoon, sand vs reef plate, shoes needed | Decides swimming and snorkelling comfort | Research batch; tags cover only part of it |
| 5 | **Heated pool in winter** | Nov–Mar is peak season and water can be 21 °C | Official pages |
| 6 | **All-inclusive drinks**: international vs local brands, bar hours | A frequent source of complaints | Official pages, review text |
| 7 | **Room count / size**: rooms known for 66 / 100 | Resort scale = crowding at the buffet and pool | Official pages, Tripadvisor description |
| 8 | **Wind shelter** (bay vs open coast) | Hurghada is windy; exposed beaches are cold in winter | Derivable from geo and coastline (OSM) |
| 9 | **Photos** | Expected on any resort card | Needs licensing; link out instead |
| 10 | **Tripadvisor ranking / Travellers' Choice** | Trust signal | Not in the current API response; skip |

## 4. Recommendation

| Priority | Include | Effort |
|---|---|---|
| **1. Now** | Merge `loving-gauss-p53ty3` (Google + Tripadvisor complete the score; HolidayCheck detail) | Merge plus checks: it also changes the resort list from 100 to 135 |
| **1. Now** | HolidayCheck aspects, traveller split, recommend %, award in the detail card (mocked up in `docs/redesign/detail-final/`) | Small |
| **1. Now** | Tripadvisor Cleanliness + Value next to the HolidayCheck aspects (they add what HolidayCheck lacks) | Small |
| **1. Now** | Tags → facts for beach, house reef, aqua park, adults-only, entertainment level, accessibility (level C) | Medium |
| **2. Next** | Seasonal price sample (#1) and year built / renovated (#3) | Medium, manual |
| **2. Next** | Recency: last-12-months score (#2) | Medium |
| **3. Later** | Sea entry, heated pool, drinks (#4–6) in the next research batch | Medium |
| **Skip** | Languages, phone/email, photo counts, audiences "business / winter sport" | No decision value |
