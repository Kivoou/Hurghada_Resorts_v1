# ADR-0010: K2 rows and tabbed detail (E2+) as defaults; ratings data additions

**Status:** accepted (2026-12-08)

## Context

The mockup round picked **K2**, a "boarding pass" row, and **E2+**, a detail with five question-led tabs. The data audit (`docs/data/DATA_INVENTORY.md`) found data that was already collected but not yet shown:
- Tripadvisor sub-ratings and the star spread;
- review counts too thin to trust;
- five doubtful platform matches;
- HolidayCheck feature tags;
- official website links.

## Decision

| Area | Decision |
|---|---|
| Defaults | `k2` row and `tabs` detail come first in the catalogue and are the defaults. The six older layouts of each kind stay choosable. |
| K2 row | Score stub with all three platforms (rating, segments, count), band and rank. Next to it: name, star chip, zone and airport distance, a 3×3 key grid, tags. Below, full width: Top / Flop, one line each, using short headlines (≤ 19 characters, `workflows/short_phrases.json`); the full text is in `title` and in screen-reader text. |
| Row height | K2 rows are sized by their content and measured by the virtualiser (`--row-h` 24 rem is only the estimate). The older layouts keep one fixed height. |
| Tabbed detail | Top part: wide score stub and key grid. Tabs: **Ratings · Guests · Fit · Stay · Data**, with ARIA tabs, roving focus, arrow / Home / End keys, and the last tab remembered per session. An always-visible sources line sits under every tab. |
| Doubtful matches | `workflows/match_review.json` lists resort and platform pairs. They are shown as "Match unverified · not scored" and left out of `composite_score`. A resort with no verified rating stays unscored. |
| Thin ratings | Fewer than 20 reviews → "few reviews" next to the count (the score already shrinks such ratings). |
| Tripadvisor detail | `ta_sub` (cleanliness, value, sleep, rooms, location, service), `ta_spread` (1★–5★ counts) and `ta_url` in the build output and the schema. Spread with ≥ 15 % 1–2★ → "polarising". |
| HolidayCheck tags | Positive-only evidence at level C. A missing tag reads "not listed", never "no". Research facts always win. |
| Website | Research fact → curated tag → Tripadvisor official URL (tracking parameters removed; not used when the Tripadvisor match is unverified). |

## Consequences

- Detail tests that need content from another tab open that tab first (tabs only). Tests in `verify_ui.spec.js` pin the classic layouts they verify.
- `tests/k2_tabs.spec.js` covers:
  - the defaults;
  - one-line Top / Flop;
  - labels for unverified matches and few reviews;
  - tab keyboard use;
  - "not listed" ≠ "no";
  - conflicts;
  - "—" for unknown values;
  - the website link.
- Still open: the Google re-run for 44 resorts (waits for the user's go-ahead), and a manual check of the 5 doubtful matches.
