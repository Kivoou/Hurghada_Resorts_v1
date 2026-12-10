# Backlog — one workstream per chat

Harvested on 2026-12-08 from the six archived chats ("Hurghada resort SPA iOS build", "UI/UX overhaul plan",
"Holidaycheck ratings collection", "Token efficiency analysis", "TripAdvisor resort scraper setup",
"Missing Tripadvisor ratings analysis") and from the restructuring audit; extended the same day by the quality round (`docs/QUALITY_PLAN.md`,
findings `Q-nn`). Each workstream is sized for one
chat; the chat's pushes go live automatically through Integrate → Deploy (ADR-0014). Rules: `CLAUDE.md`.

| ID | Workstream | Needs owner go-ahead | Depends on |
|---|---|---|---|
| WS-2 | Match verification & fact conflicts | Yes, if Tripadvisor re-checks are used (≤ 75 calls) | — |
| WS-3 | Research the 45 unresearched resorts | No | — |
| WS-4 | Dashboard: rating-reliability signals | No | WS-2 helpful |
| WS-5 | Platform hygiene & reproducibility | No | — |
| WS-6 | Launch readiness (terms, legal, licence, device test) | Yes: legal decisions | — |
| WS-7 | Native iOS app (plan `ios/docs/PLAN.md`, ADR-0015) | No (started 2026-12-08); device install steps are the owner's | — |
| OA | Owner actions (repository settings, decisions) | owner only | — |

## WS-2 · Match verification & fact conflicts
- Doubtful platform matches: hrg-015 (Bella Rose), 029 (Old Vic), 053 (Calimera Blend vs Golden 5 City), 127, 134 → confirm or correct; remove from `match_review.json` when settled.
- Fact conflicts: aqua park at hrg-044 Titanic Royal and hrg-081 Jaz Makadi Oasis (research "no" vs HolidayCheck tag "yes").
- Room-count conflicts vs Tripadvisor descriptions: hrg-001 (100 vs 129), hrg-099 (236 vs 190), hrg-077 (unclear).
- Optional: automatic shorter-name retry for Tripadvisor misses; re-check early matches (budget-bound).
- *Added by WS-1 (2026-12-10):*
  - Doubtful Google matches (in `match_review.json`): hrg-106 Casablanca Beach → a single chalet listing; hrg-115 Florenza Khamsin → a real-estate sales listing. Find the resort's own Google place or record a final miss.
  - Plausible Google matches the name rule rejected — research the names, then add aliases and re-check (1 call each, owner go-ahead): hrg-113 Beirut Hotel ↔ "Hotel Beirut Beach" 53 m; hrg-121 Sea Shell ↔ "Shellghada Hotel and Beach" 104 m; hrg-127 El Samaka Beach ↔ "Elsamaka Beach" 534 m.
  - hrg-029 Old Vic would now match Google "Old Vic Beach Hurghada" (23 m) via its alias; deliberately not re-checked while its Tripadvisor match is doubtful.
- *Added by the quality round:*
  - Platform disagreement (Q-05): hrg-054 Mirage Bay, HolidayCheck 2.4 / 6 on 1 961 reviews vs Tripadvisor 3.7, Google 3.3 → check it is the same hotel; record the outcome.
  - Evidence grading (Q-04, `docs/generated/DATA_QUALITY.md` §3.4): 11 level-A facts rest on a hotel-group homepage only — hrg-023 Arabia Azur (azurhospitality.com, 5 facts), hrg-033 Pickalbatros Blu Spa (pickalbatros.com, 5 facts), hrg-076 Prima Life Makadi (primalife-egypt.com, 1 fact + 1 duplicate URL) → cite the hotel's own page or regrade to B/C.
  - Contradictions: hrg-033 is adults 16+ but has `kids_club` / `aqua_park` = yes at level A (likely the sister resort's page); hrg-003 Three Corners Ocean View and hrg-019 Ananea are `adults_only` without `min_age`.
  - Once grading findings and doubtful matches reach 0, promote both to hard rules in `workflows/lib/dq.mjs` (QUALITY_PLAN phase 5).
- **Done when:** `match_review.json` is empty or every entry has a final decision recorded; `docs/generated/DATA_QUALITY.md` §3.1 and §3.4 empty or explained.

## WS-3 · Research the 45 unresearched resorts
- Method and format: `docs/data/RESEARCH_TRACKER.md`, `docs/data/RUBRICS.md`; validate with `npm run research:check`.
- Use HolidayCheck tags as positive-only level-C evidence (98 % agreement measured, `docs/data/DATA_INVENTORY.md` §1.5).
- **Done when:** 135 / 135 researched; STATUS §3 updated.

## WS-4 · Dashboard: rating-reliability signals
- "Few reviews" marker for counts < 20 (14 resorts) and a minimum-count rule for the composite score (proposal: 30).
- ~~"Polarising" flag~~ — already shipped (`src/features/variants/tabsDetail.jsx`, `POLARISING_PCT = 15` in `src/domain/ratingsInsight.js`, tested); closed by the quality round (Q-20).
- Verify what of `docs/data/DATA_INVENTORY.md` §2 is already shipped in K2 / tabbed detail (HolidayCheck detail is), close the rest.
- Scoring prior: implement whatever the owner decides in `docs/adr/0013-composite-score-prior.md` (proposed: empirical prior ≈ 0.85 together with the minimum review count); keep the golden values in `src/scoring.test.mjs` in step.
- Thin ratings are listed per platform in `docs/generated/DATA_QUALITY.md` §3.3 (16 values, 14 resorts).
- **Done when:** Playwright covers the new markers; ADR-0013 accepted or rejected; ADR added if the scoring rule changes.

## WS-5 · Platform hygiene & reproducibility
- Write a generator (planned name: workflows/export_all_sources.mjs) + `npm run export` that reproduces `exports/resorts_all_sources.{json,csv}`, and add them to the drift check.
- hrg-119's name contains a Cyrillic "а" (U+0430: "Sunrise Holidаys Resort"), so searching "holidays" in the app misses it. Fix the name at its source and add a data-quality rule against mixed-script names.
- Triage the 446 validator warnings (grouped in `docs/generated/DATA_QUALITY.md` §3.5; fix or downgrade with reason; WS-2 owns the grading and contradiction classes).
- CI hardening (Q-17): pin actions by commit SHA (record the versions in the monthly review). Permissions are already scoped to the deploy job (ADR-0014).
- Dev-tooling advisories (Q-16): 4 moderate in glob / minimatch via workbox-build; re-check monthly (`npm outdated`, `npm audit`); never apply `npm audit fix --force` (downgrade).
- Register the exports generator in `workflows/lib/registry.mjs` (producer field) once it exists; the catalogue currently says "NONE".
- Consider (ADR first): rename `workflows/` → `pipeline/` to end the confusion with `.github/workflows/`.

## WS-6 · Launch readiness
- Read and record the storage/display terms of Google Places, Tripadvisor Terra and HolidayCheck; decide per platform (ADR).
- Licence (Q-18): the public repo has no LICENSE. Code licence is free to choose; the dataset is derived from OpenStreetMap (ODbL, attribution + share-alike) and contains platform ratings that cannot be relicensed — decide per part (ADR) and add attribution in the app's About view.
- Legal notice (Impressum) with real operator details.
- Real iPhone + VoiceOver walk-through; record results in STATUS §2.

## WS-7 · Native iOS app
- Plan: `ios/docs/PLAN.md` (phases P0–P10, gates, work packages); decision `docs/adr/0015-native-ios-app.md`.
- iOS state and open work live in the iOS folder's own status and backlog files from P1 on (single source for
  iOS); this item only points there.
- Owner steps (asynchronous, never blocking the chats): update the iPhone to iOS 27; install once via Path A
  (Xcode on a Mac) or Path B (AltStore Classic / SideStore with a computer once), plan §8.4; weekly re-sign.
- **Done when:** v1.0 (milestone M4) runs on the owner's iPhone.

## OA · Owner actions (one-time, ~5 minutes, all possible on the iPhone)
- ~~**Set `INTEGRATE_TOKEN`**~~ — done (verified 2026-12-08: Integrate passed its token check and fast-forwarded main).
- Delete the old Actions secrets `TRIPADVISOR_API_KEY`, `GOOGLE_PLACES_API_KEY` (no workflow uses them any more). Optional hardening: turn the Google key (now a plain environment variable) into a network secret (`docs/OPERATIONS.md` §5.2).
- Settings → Code security: enable **secret scanning**, **push protection**, **Dependabot alerts** (alerts only; no PRs) — Q-14.
- Decide `docs/adr/0013-composite-score-prior.md` (accept, amend or reject) — tell any chat.

## Done
- 2026-12-09 · WS-7: native iOS app 0.1.0 released through CI (`ios/docs/STATUS.md`); remaining iOS work in `ios/docs/BACKLOG.md`.
- 2026-12-08 · WS-7 started: iOS coding strategy plan `ios/docs/PLAN.md`, ADR-0015 accepted on the owner's start instruction.
- 2026-12-08 · Restructuring: docs consolidated, coverage HolidayCheck defect fixed, Tripadvisor ledger merge, reproducibility gate, `CLAUDE.md` contract.
- 2026-12-08 · Quality round: data-quality gate (7 hard rules, scorecard, lineage manifest, data dictionary), data catalogue, closed schema, removal script fix, evidence-grading rule, scoring golden tests, config + docs checks, runbook, ADR-0011/0012, ADR-0013 proposed — `docs/QUALITY_PLAN.md`.
- WS-4 "polarising" flag: found already shipped (`tabsDetail.jsx`).
- 2026-12-10 · WS-1 Google ratings: 34 calls, 30 matched (121 / 135), 2 flagged doubtful, 12 documented misses; Google miss explanations fixed (they quoted Tripadvisor's rule).
- 2026-12-08 · Automated integration without PRs (ADR-0014): Integrate → Deploy, ledger union merge driver, API workflows / Dependabot / PR template removed, `ta-ledger` retired, merged chat branches cleaned up automatically.
- HolidayCheck detail shown in the tabbed detail (`src/features/variants/tabsDetail.jsx`, PR #25).
