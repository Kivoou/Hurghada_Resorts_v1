# iOS status — single source of truth for the iOS app

_As of 2026-12-09 · plan `ios/docs/PLAN.md` v1.1 · autonomous mode (plan §11.8) · latest release **0.1.0** (rolling `ios-latest`, build = commit count)._

## 1. Phase state

| Phase | State | Evidence |
|---|---|---|
| P0 Readiness & delivery chain | ✅ CI chain · ⏳ device proof (owner) | rolling release `ios-latest` published by CI (IPA 1.42 MB + AltStore v2 source) |
| P1 Foundation | ✅ | project.yml, packages, tools, guard, CI gates, docs |
| P2 Data & core | ✅ | parity 100 %: 490 queries, 183 fuzzy, 520 states, 70 facet cases, 100 links, 40 compare sets, 135 scores |
| P3 Design system | ✅ | generated Display-P3 palette (contrast-gated), components, Dynamic Type layouts |
| P4 Resorts + Detail | ✅ | K2 rows, sort, filters, swipe/context actions, relaxers, 5-tab detail (`.tabs` picker) |
| P5 Search | ✅ | bottom search field (search tab activates it), tokens from understood phrases, suggestions, Smart search (Labs, Foundation Models, validated) |
| P6 Map | ✅ | clusters, 4 colour modes, satellite reef view, airport rings, selection card |
| P7 Saved / Compare / Share | ✅ | reorder, notes, saved searches, backup/restore, compare tray (bottom accessory), share links |
| P8 Insights | ✅ | 6 chart cards from precomputed statistics, Audio Graphs, tap-to-filter |
| P9 System integration | ✅ | App Intents + App Shortcuts, Spotlight (`IndexedEntity`), widgets (Top, Shortlist), deep links, Quick Actions, background refresh (expiry reminder, widgets) |
| P10 Hardening | ✅ in CI · ⏳ device | diagnostics, unclean-exit marker, expiry banner/reminder + background refresh, TipKit, accessibility audits clean (list + detail), filters pinned outside List cells; open: VoiceOver order tests, owner device checks |

## 2. Gates (latest green run, commit bef8aba)

| Gate | Result |
|---|---|
| L tier `ios/Tools/check.sh` (Linux) | ✅ generate --check, guard + self-test, detect self-test, swift format --strict, 37 Core tests, coverage 94.6 % |
| `ios-core` (GitHub Ubuntu, Swift 6.4.3) | ✅ |
| `ios-app` (GitHub `xcode-27`, Xcode 27.2, iPhone 17 Pro Max iOS 27.2 simulator) | ✅ build 0 errors / 0 warnings · 18 / 18 tests: unit (deep links, Quick Actions, symbols), journeys J1–J5, J14, J15, launch, tabs, accessibility audits (list + detail) · IPA 1.40 MB, checks passed |
| `iOS release` | ✅ → `ios-latest` (IPA + AltStore v2 source) |
| Visual QA (loop L3) | 4 rounds on CI screenshots: 8 defects fixed (label truncation, cluster titles, chart labels, plurals, compare row tint, hidden search field, header hit area, filter-bar Dynamic Type) |
| CI runner stability | UI tests retry up to 3 attempts (each must pass once); 2 infrastructure re-runs recorded (lost helper connection; runner cancelled after 15 min without steps) |

## 3. Owner checklist (asynchronous, plan Appendix E) — answer `OK` / `ISSUE: …`

| # | Item | State |
|---|---|---|
| E1 | Install via `ios/docs/RUNBOOK.md` (Path B source: `https://github.com/Kivoou/Hurghada_Resorts_v1/releases/download/ios-latest/source.json`); Settings shows 0.1.0 and data 2026-12-08.14c565 | ⏳ |
| E3–E8 | List scroll, detail tabs, filters, themes, largest text, VoiceOver row + detail header | ⏳ |
| E9–E12 | Search tokens, map + satellite, save/compare/share/backup, Spotlight + Shortcuts + widgets | ⏳ |
| E13 | Signature expiry date in Settings matches the store app | ⏳ |

## 4. Feature flags
`smartSearch` (Labs, off by default; needs Apple Intelligence) · `remoteRefresh` — P11, not built.

## 5. Learnings
- Parity suite passed first run; mutation test proved it bites (two one-character changes caught).
- Exported SDK interfaces caught two wrong assumptions before CI (`AppDependency` wrapper, `@Sendable` WidgetKit completions).
- CI simulator accessibility snapshots time out on 135-row / 135-annotation hierarchies → journeys run on filtered launches; worth a VoiceOver check on the device (E8).
