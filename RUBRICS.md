# Research rubrics

How values are defined, sourced and checked. The validator (`npm run research:check`) enforces the machine-checkable parts.

## Evidence levels

| Level | Meaning | In the score? | Shown as |
|---|---|---|---|
| **A** Verified | Official page opened and read, **or** ≥ 2 independent sources confirmed on the pages | yes | green badge |
| **B** Sourced | An official page is named in a search result, **or** ≥ 2 *independent* providers agree | yes | blue badge |
| **C** Estimate | One listing, or only a search summary | no | grey "Est." |
| **X** Conflict | Sources disagree; the other values are kept in `alt` | no | amber "Conflict" |

**Independence:** Expedia, Hotels.com, Travelocity, Orbitz and Wotif share one data feed and count as **one** source.
**Current limit:** no value has reached level A, because Tripadvisor/HolidayCheck block automated access and hotel pages were only seen through search summaries.

## Fields

| Field | Definition | Range |
|---|---|---|
| `board` | Main board plan | All Inclusive · Ultra All Inclusive · Half Board · Full Board · Bed & Breakfast |
| `price_tier` | 1–4 from stars, brand positioning and tour-operator category (no live prices). **When no source exists it is estimated from OSM stars (3★→1, 4★→2, 5★→3, level C "est."); tier 4 needs a source** | 1–4 |
| `beach_type` | sandy · house_reef (reef reachable from the beach) · lagoon · pontoon (jetty to reef) · mixed | enum |
| `sea_entry` | sand · partly_coral · reef_plateau (water shoes advised) | enum |
| `guest_profile` | family (kids' club or kids' pool or family-marketed), couples, adults_only, divers, kitesurfers, budget | set |
| `min_age` | Official minimum age of an adults-only resort | 12 / 16 / 18 |
| `year_built`, `renovation` | Opening year; last **full or major** renovation (not one wing) | 1980–2026, renovation ≥ build |
| `rooms` | Number of rooms/units | 10–3000 |
| `dining` | Per type: `restaurants` (total, type unstated), `buffet`, `a_la_carte`, `bars`, `cafes`: count + all-inclusive status `included` / `limited` / `extra` / `n/a` (not stated) | 0–30 each, ≤ 40 total |
| `aqua_park`, `kids_club`, `dive_centre`, `kite_centre`, `spa`, `gym`, `accessible` | On site, true/false. Omit if unknown | bool |
| `ta`, `hc` | Researched rating `{rating, count}` (TA 1–5, HC 1–6) | – |

## Guest upsides and downsides

- At least 3 of each. Fewer is allowed but flagged "incomplete".
- Own wording, ≤ 12 words each. `n` = number of independent sources; `n < 2` is a validator warning and shows as "1×".
- Reviews from the last 24 months where dated; `period` records the window ("undated" when listings carry no date).
- A theme may appear on both sides (e.g. rooms) when sources disagree.

## Validator

Errors (block the build): missing source for A/B, unknown level, value out of range, renovation before build, future date, non-https source, unknown field, duplicate or over-long points, missing review period, conflict without alternatives.
Warnings: older than 24 months (ratings 12), single-source points, fewer than 3 points, adults-only with kids' club, B&B with all-inclusive dining.

## A resort is "done" when

Website, year built, board, price tier, beach type, guest type and dining are present (no conflict), ≥ 3 upsides, ≥ 3 downsides, status operating.
