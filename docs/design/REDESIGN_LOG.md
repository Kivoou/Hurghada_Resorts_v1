# Redesign log — UI/UX overhaul (spec v4)

Screenshots: `docs/design/reference/` (final design only; earlier iterations are in git history: commit 3572d7d, folder docs/redesign) (iPhone 13 Pro Max profile and 1440×900 desktop, @2x). Decisions: `docs/adr/` (ADR-0001 to ADR-0008).

## What changed

| Area | Before | After |
|---|---|---|
| Layout | 40/60 map/list split | Fixed map (46 % of viewport); the sheet slides over it with parallax; a sticky glass header turns into a "map strip" button when stuck; split view from 1024 px |
| Theme | Single light UI | **Dusk** (dark pastel, default), **Sand** (light), **System**; OKLCH tokens with a contrast gate (50 pairs, WCAG 2.2 + APCA) |
| Rows | Tall cards | 80.75 px rows (`--row-h`): completeness ring, meta line (zone · board · ✈ km), tags, top upside, price pips, facility icons |
| Colour meaning | Decorative | Colour mode for markers and row edges: beach / price / data / score; unknown values are hatched or dashed, never coloured |
| Overview | — | Insights strip: summary, zones histogram (tap to filter), data-health evidence bar |
| Table | — | Semantic `<table>` with priority columns via `fitColumns`, falling back to stacked rows; three density levels |
| Search | Island | Bottom glass dock; facet counts on every chip; coverage notes; "Show N resorts" |
| Empty state | Reset only | Relaxers ("remove X → N results") plus Clear filters |
| Decide | — | Shortlist (optimistic, undo toast, persisted), Compare ≤ 3 with highlighted differing rows, Share |
| State | In memory | URL round trip (filters, sort, view, open resort); Back closes the detail; invalid values are dropped |
| Detail | Sheet | Morphs from its row; jump nav with scroll-spy; prev/next; why-match; evidence bar; facts grid |
| Map | CARTO | OSM tiles (ADR-0005), airport rings, semantic labels from zoom 13, hover halo, coastline fallback offline |
| Boot | Blank | Static skeleton with exactly the real geometry; D1 "data unavailable" screen with retry |
| Data | Inside the JS bundle | Fetched hashed JSON asset (ADR-0006) |

## Test-ID changes
- Unchanged and still used by the original 20 tests: `resort-card`, `result-count`, `island-trigger`, `dynamic-island`, `search-input`, `show-results`, `reset-filters`, `chip-*`, `intent-row`, `sort-select`, `resort-detail`, `detail-close`, `about-*`, `level-legend`, `fact-*`, `sources`, `selection-reason`, and the others.
- New: `map-strip`, `colour-mode`, `map-legend`, `explore-toggle`, `insights`, `widget-*`, `active-rail`, `relaxer`, `view-toggle`, `resort-table(-wrap)`, `density`, `shortlist-toggle`, `compare-open`, `compare-sheet`, `compare-close`, `detail-shortlist`, `detail-compare`, `detail-prev`, `detail-next`, `row-shortlist`, `row-compare`, `toast`, `toast-action`, `theme-switch`, `unavailable`, `intent-menu`.
- **Changed test:** "40/60 split" now asserts the new layout contract: the map is 46 % of the viewport and the sheet overlaps it by 22 px. Every other original assertion is unchanged.

## Quality gates (all green)

| Gate | Result |
|---|---|
| `npm run guard` | ok: boundaries, colours, deprecated APIs, tokens and contrast |
| `npm run lint` | 0 errors; 1 informational warning (React Compiler skips the virtualiser hook) |
| `npm run test:unit` | 56 / 56 (pipeline + 12 domain suites) |
| Playwright | 43 / 43 (20 original + 21 redesign + 2 PWA); 123 / 123 on `--repeat-each 3` |
| `npm run build` | ok |

## Defects found by the new gates and fixed
- **Sticky glass did not render** (`.material` overrode `absolute`; the intent menu was also mispositioned). Fixed with `:where()`.
- **Smooth scroll stopped 31 px short** when the header switched from strip to grabber, because the header height changed mid-scroll and scroll anchoring kicked in. Fixed by reserving a constant 32 px slot for both.
- **The skeleton was 12 px shorter than real rows and 71 px out of place.** Both now use the shared `--row-h` and the reserved header and insights height; Δ < 0.1 px.
- **Compare and table text** clipped or overflowed. Compare uses a wider inspector with line-clamped names; table cells ellipsize within their column budget.

## Deviations from spec v4 (honest list)
1. **No npm workspaces:** directory modules plus a guard instead (ADR-0001).
2. **No WebKit project:** only Chromium is installed in this environment. Test on a real iPhone before launch.
3. **No swipe actions on rows:** long press and right-click open the intent menu instead, with sr-only buttons for keyboard and VoiceOver users.
4. **The Fuse index is not serialised** (ADR-0002).
5. **CARTO was replaced by OSM tiles** (ADR-0005).
6. **"Main JS ≤ 50 %" holds only for the entry chunk**, which fell 69 % (232 → 72.6 kB gz). Total JS + data grew by about 18 % because of the new features.
7. **Glass-budget examples** come out at 118 and 159, not the spec's 119 and 158 (ADR-0007).
8. **Sort options** show availability reasons but are not disabled, so you can still sort by score while 0 resorts are rated.
9. **The freshness widget is hidden** until real time-series data exists. Nothing is fabricated.
10. **New service-worker versions** activate at the next launch, never by reloading mid-session (D5/D6).

## Layout choices (row and detail, 1 + 5 each)
Pick in **About → Layouts**; the choice is saved on the device. Screenshots: `docs/design/reference/layouts-cards.png`, `docs/design/reference/layouts-details.png`. Decision record: ADR-0009.

| # | Row layout | Height | Leads with |
|---|---|---|---|
| 0 | Classic (current) | 4.75 rem | Completeness ring, tags, top upside; now shows the HolidayCheck rating instead of "Ratings pending" |
| 1 | Scoreboard | 4 rem | Large score, band, HolidayCheck and review count, stars, price, board, area |
| 2 | Ledger | 3.25 rem | One line with columns: score, HolidayCheck, price, board, rooms, airport km (header row above the list) |
| 3 | Verdict | 5.25 rem | Strongest praise and criticism (+N more), score, HolidayCheck |
| 4 | Fact chips | 4.25 rem | Rooms, restaurants + bars, board, price, six facility icons (yes / struck-through no / faded unknown) |
| 5 | Place | 4.25 rem | Airport, town, sea distance and site size, with mini bars ranked against all resorts |

| # | Detail layout | Leads with |
|---|---|---|
| 0 | Classic (current) | Sections with jump navigation |
| 1 | Dashboard | Tiles: score and rank, HolidayCheck, stars, price, board, rooms, dining, facilities, distances, praise and criticism |
| 2 | Spec sheet | Grouped two-column data sheet; each group lists its unknown fields on one "Unknown" line |
| 3 | Review digest | Score band, rank, platform bars, guest comments weighted by number of sources |
| 4 | In context | Eight metrics placed against all resorts and against the resort's area |
| 5 | Checklist | Ten traveller needs answered yes, no, known or unknown, with evidence badges |

**Gates:**

| Gate | Result |
|---|---|
| Unit tests | 103 / 103 (adds `profile.test.mjs`) |
| Playwright | 67 / 67; 192 / 192 on a 3× repeat |
| Guard | ok, with the new rule that stores don't import features |

## K2 rows + tabbed detail (E2+) become the defaults (ADR-0010)

| Change | Detail |
|---|---|
| Rows | `k2` boarding pass: score stub (3 platforms), header, 3×3 key grid, tags, full-width Top / Flop on one line each |
| Detail | `tabs`: stub and key grid, then Ratings · Guests · Fit · Stay · Data, plus an always-visible sources line |
| Data | Tripadvisor sub-ratings (134), star spread (135), website (114, was 29), match review (5 resorts), short headlines (381) |
| Honesty | "Match unverified · not scored", "few reviews", "not listed" (never "no") for features from tags |

**Gates:**

| Gate | Result |
|---|---|
| Unit tests | 135 / 135 (adds `ta_detail.test.mjs` and `ratingsInsight.test.mjs`) |
| Playwright | 80 / 80 (adds `k2_tabs.spec.js`; layout matrix now 7 + 7) |
| Guard / lint | ok / no errors |
