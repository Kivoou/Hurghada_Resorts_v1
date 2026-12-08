# Detail card E2+ (tabs, optimised)

The top part is final: score stub, perforation, header with star chip, and the K2 key grid.
Below it, five tabs, each answering one question:

| Tab | Question | Content |
|---|---|---|
| Ratings | How good is it, and at what? | Award; rank per platform (top x %); category matrix (HolidayCheck /6 and Tripadvisor /5 side by side, ▲▼ vs the average of all resorts); traveller types; Tripadvisor review spread with the share of 1–2 star reviews |
| Guests | What do guests say? | HolidayCheck "guests highlight" (fingerprint tags), Top / Flop with source count |
| Fit | Is it right for us? | Mostly visited by (share of reviews), rated highest by (only when the lead is ≥ 0.1), age policy, beach; 12 features from research (A/B) and HolidayCheck tags (C), with "not listed" ≠ "no" |
| Stay | What do we get, and where? | Meal plan, price, rooms, built, dining; location ranks (sea, town, airport, rooms, site); map link |
| Data | Can I trust it? | Evidence stack, rating sources with read dates, fact sources |

Interaction:
- The tab bar sticks below the header, with a sliding indicator in the band colour.
- ARIA tabs with roving focus: ←/→, Home and End move between tabs.
- The last tab is remembered.
- A dimmed label with a dot marks a tab that has no researched data yet.
- Each panel opens with a one-line summary.

Data used: `resorts_master.json` (`hc_detail`), and `exports/resorts_all_sources.json` for the Tripadvisor sub-ratings and star breakdown.
Production needs the Tripadvisor sub-ratings and breakdown added to the build output.

Regenerate: run `node genp.mjs` in a folder that also holds `detail.css` and `e2plus.css`.
