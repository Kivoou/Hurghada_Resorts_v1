# iOS app — chat contract (extends the root CLAUDE.md; both apply)

Plan: ios/docs/PLAN.md · State: ios/docs/STATUS.md · Work: ios/docs/BACKLOG.md · How-to: ios/docs/RUNBOOK.md

## Start (≤ 10 k tokens)
1. ios/Tools/setup_linux.sh (Swift toolchain, idempotent). 2. Read ios/docs/STATUS.md and your backlog item.
3. ios/Tools/plan.sh <P-id or WP-id> — never read the whole plan. 4. ≤ 10-line plan of attack + one task per WP.

## Hard rules
- Scope: ios/ and the iOS CI files. Web/data files are read-only except (a) the named exports the bundle
  generator reads and (b) a Swift port forced by a web algorithm change (plan §6.5).
- ResortCore imports Foundation only; no Date(), Locale.current or locale-aware string APIs in it.
- Zero package dependencies. Data outputs (bundle, widget data, fixtures) are never committed; the generated
  palette and icon are committed and drift-checked (root rule 5).
- Swift 6 mode, complete concurrency, warnings are errors. No force unwrap, try!, as!, DispatchQueue,
  @unchecked Sendable, print — unless the line says // guard:allow <reason>.
- Colours only from Palette, fonts only from the type ramp, identifiers only from AccessibilityID,
  interface strings only through the String Catalog, data values only through DataFormat.
- Files ≤ 400 lines. One primary type per file.
- A missing value beats a wrong one: unknown is "—", never 0 or "No". Use the wording in plan Appendix C.
- Never: enable a paid-only capability, change bundle ids, commit a team id or signing file, call a paid API,
  skip or loosen a test to get green, open a pull request, push to main.

## Before every commit
- ios/Tools/check.sh green (L tier) AND root `npm run check` green (root rule 4 — docs:check scans ios/ too).
- Push only coherent, complete steps — every push goes live (main + rolling iOS release).
- After the push: ios/Tools/ci/wait_run.sh <sha> in the background (Integrate, Deploy, ios-release).
  Red is yours: ios/Tools/ci/fetch_summary.sh <run-id>, fix, push.

## Agents (plan §11)
- Contract committed locally before fan-out; builders in worktrees commit on their own branch, never push;
  the lead merges after checking the touched files. Critics are read-only (Explore) and get one slice each.
- Builder briefs start with plan Appendix F's preamble; reports ≤ 400 words; never read transcripts.
- Look up iOS API signatures in the exported SDK interfaces (plan §9.3), not from memory.

## Token rules (plan §11.5)
- Never read the dataset or bundle (use jq). grep, then sed -n ranges. First compiler error per file only.
- Screenshots ≤ 12, ≤ 1000 px, changed screens only. Edit, don't rewrite. Batch independent calls.

## Finish
- Phase DoD (plan §10.6), critic round, iOS status + backlog + root WS-7 line updated in the last push,
  Integrate + Deploy + ios-release green, report: what is installable, which device checks (Appendix E), what next.

## Commands
| Purpose | Command |
|---|---|
| Swift toolchain (Linux) | ios/Tools/setup_linux.sh |
| Generate bundle, widget data, fixtures, palette (--check: drift) | node ios/Tools/generate.mjs |
| L-tier gate (full / one area) | ios/Tools/check.sh · ios/Tools/check.sh --fast <area> |
| Plan section | ios/Tools/plan.sh <P4 / WP-4.3 / 6> |
| Wait for CI / read its summary | ios/Tools/ci/wait_run.sh <sha> · ios/Tools/ci/fetch_summary.sh <run-id> |
| Mac (Path A) bootstrap | ios/Tools/mac/bootstrap.sh |
