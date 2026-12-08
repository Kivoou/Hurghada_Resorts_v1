# Backlog — one workstream per chat

Harvested on 2026-12-08 from the six archived chats ("Hurghada resort SPA iOS build", "UI/UX overhaul plan",
"Holidaycheck ratings collection", "Token efficiency analysis", "TripAdvisor resort scraper setup",
"Missing Tripadvisor ratings analysis") and from the restructuring audit. Each workstream is sized for one
chat, one branch (`claude/<ws-id>-<topic>`) and one PR. Rules: `CLAUDE.md`.

| ID | Workstream | Needs owner go-ahead | Depends on |
|---|---|---|---|
| WS-1 | Google ratings completion | Yes: ≈ 44 Google calls | — |
| WS-2 | Match verification & fact conflicts | Yes, if Tripadvisor re-checks are used (≤ 75 calls) | — |
| WS-3 | Research the 45 unresearched resorts | No | — |
| WS-4 | Dashboard: rating-reliability signals | No | WS-2 helpful |
| WS-5 | Platform hygiene & reproducibility | No (ledger-branch sync: yes) | — |
| WS-6 | Launch readiness (terms, legal, device test) | Yes: legal decisions | — |

## WS-1 · Google ratings completion
- 30 resorts never fetched (daily quota hit) + 14 rejected, several being renames now covered by aliases.
- Run Actions → **Pipeline** → *Run workflow* → `refresh_data`, `only=google`, `recheck` = the 14 rejected ids, after 09:00 CET.
- Commit the downloaded `ratings` artifact, `npm run data`, update STATUS §3.
- **Done when:** every resort has a Google value or a documented miss reason.

## WS-2 · Match verification & fact conflicts
- Doubtful platform matches: hrg-015 (Bella Rose), 029 (Old Vic), 053 (Calimera Blend vs Golden 5 City), 127, 134 → confirm or correct; remove from `match_review.json` when settled.
- Fact conflicts: aqua park at hrg-044 Titanic Royal and hrg-081 Jaz Makadi Oasis (research "no" vs HolidayCheck tag "yes").
- Room-count conflicts vs Tripadvisor descriptions: hrg-001 (100 vs 129), hrg-099 (236 vs 190), hrg-077 (unclear).
- Optional: automatic shorter-name retry for Tripadvisor misses; re-check early matches (budget-bound).
- **Done when:** `match_review.json` is empty or every entry has a final decision recorded.

## WS-3 · Research the 45 unresearched resorts
- Method and format: `docs/data/RESEARCH_TRACKER.md`, `docs/data/RUBRICS.md`; validate with `npm run research:check`.
- Use HolidayCheck tags as positive-only level-C evidence (98 % agreement measured, `docs/data/DATA_INVENTORY.md` §1.5).
- **Done when:** 135 / 135 researched; STATUS §3 updated.

## WS-4 · Dashboard: rating-reliability signals
- "Few reviews" marker for counts < 20 (14 resorts) and a minimum-count rule for the composite score (proposal: 30).
- "Polarising" flag when 1–2-star reviews ≥ 15 % (Tripadvisor spread already in data as `ta_spread`).
- Verify what of `docs/data/DATA_INVENTORY.md` §2 is already shipped in K2 / tabbed detail (HolidayCheck detail is), close the rest.
- **Done when:** Playwright covers the new markers; ADR added if the scoring rule changes.

## WS-5 · Platform hygiene & reproducibility
- Sync branch `ta-ledger` with `main`'s ledger (merge, never overwrite) — or run any Tripadvisor Action, which now merges.
- Write a generator (planned name: workflows/export_all_sources.mjs) + `npm run export` that reproduces `exports/resorts_all_sources.{json,csv}`, and add them to the drift check.
- Triage the 434 validator warnings (group by type; fix or downgrade with reason).
- Delete the merged remote chat branches (`claude/keen-thompson-9ssj9i`, `claude/loving-gauss-p53ty3`, `claude/modest-lamport-zg2jcc`, `claude/stoic-sagan-xvplan`).
- Consider (ADR first): rename `workflows/` → `pipeline/` to end the confusion with `.github/workflows/`.

## WS-6 · Launch readiness
- Read and record the storage/display terms of Google Places, Tripadvisor Terra and HolidayCheck; decide per platform (ADR).
- Legal notice (Impressum) with real operator details.
- Real iPhone + VoiceOver walk-through; record results in STATUS §2.

## Done
- 2026-12-08 · Restructuring: docs consolidated, coverage HolidayCheck defect fixed, Tripadvisor ledger merge, reproducibility gate, `CLAUDE.md` contract.
- HolidayCheck detail shown in the tabbed detail (`src/features/variants/tabsDetail.jsx`, PR #25).
