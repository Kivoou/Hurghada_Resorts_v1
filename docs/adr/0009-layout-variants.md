# ADR-0009 — Choosable row and detail layouts (1 + 5 each)

**Status:** accepted

## Context
The latest rating import changed what the app can show. Counts are resorts out of 100:

| Data | Resorts |
|---|---|
| Composite score | 95 |
| HolidayCheck rating (0–6) and review count | 95 |
| Google rating | 0 |
| Tripadvisor rating | 0 |
| Upsides / downsides | 85 / 75 |
| Rooms | 66 |
| Dining | 66 |
| Board | 64 |
| Price | 76 |
| Spa | 41 |
| Kids' club | 41 |
| Aqua park | 38 |
| Beach type | 28 |
| Guest type | 27 |
| Year built | 14 |
| Renovation year | 7 |
| Sea entry | 0 |
| Airport and town distance, coast distance | 100 |
| Site size | 97 |

Before this change, the Classic row showed "Ratings pending" whenever a resort had no Google rating, so 95 rated resorts were wrongly marked as pending.

## Decision
- **Classic:** shows the HolidayCheck rating when there is no Google rating.
- **Choices:** five more layouts each for rows and details, picked in *About → Layouts*. The choice is saved on the device as `prefs.card` and `prefs.detail`.
- **Lead with well-covered data:** the new layouts lead with score, HolidayCheck, guest comments, rooms, dining, price and distances. Sparse fields (beach and guest type, build year) are shown but de-emphasised.
- **Shared logic:** `src/domain/profile.js` (pure, unit-tested) is the single source for all layouts. It provides the rating summary, facility yes/no/unknown, dining totals, rankings overall and by area, and the traveller checklist.
- **Row height:** each row layout has a fixed height (`src/domain/layouts.js` `rowH`). It is applied through `html[data-card]` before first paint, so the boot skeleton reserves the right height for every layout.
- **Every detail layout ends with provenance:** an OpenStreetMap link, the website and the research sources.

## Consequences
- Each layout is covered by e2e tests:
  - Row layouts: geometry, a text label alongside every colour, accessible names, no overflow.
  - Detail layouts: the HolidayCheck value, the top guest comment, provenance, unrated shown as unrated, unknown shown as unknown.
- A new guard rule stops stores from importing features (the registry lives in `src/domain`).
- **Lesson learned:** `cn()` uses tailwind-merge, which drops a `leading-*` class that comes before a font-size class. Put `leading-*` last.
