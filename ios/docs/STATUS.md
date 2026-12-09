# iOS status — single source of truth for the iOS app

_As of 2026-12-09 · plan `ios/docs/PLAN.md` v1.1 · autonomous mode (plan §11.8)._

## 1. Phase state

| Phase | State | Notes |
|---|---|---|
| P0 Readiness & delivery chain | 🟡 CI chain pushed; device proof pending (owner, asynchronous) | Linux tier proven in-session (Swift 6.4.3, swift-format) |
| P1 Foundation | 🟡 in this push | project.yml, packages, tools, guard, CI, docs |
| P2 Data & core | ✅ on Linux | 31 tests, parity 100 % (490 queries, 183 fuzzy, 520 states, 70 facet cases, 100 links, 135 scores) |
| P3 Design system | 🟡 first components | palette generated + contrast-gated; components pending CI compile |
| P4–P8 Features | 🟡 first full version | Resorts, Filters, Detail (5 tabs), Search, Map, Saved, Compare, Insights, Settings, Diagnostics |
| P9 System integration | 🟡 widgets (Top, Shortlist) | App Intents, Spotlight, Quick Actions open |
| P10 Hardening & v1.0 | ⏳ | |

## 2. Gates (latest local run)

| Gate | Result |
|---|---|
| L tier `ios/Tools/check.sh` | ✅ generate --check, guard (+ self-test), detect self-test, swift format --strict, 31 Core tests |
| M tier (`ios-app` job) | ⏳ first run with this push |
| Release (`iOS release`) | ⏳ first run when main moves |

## 3. Owner checklist (asynchronous, plan Appendix E)

| # | Item | State |
|---|---|---|
| E1 | Install via Path A or B (`ios/docs/RUNBOOK.md`), Settings shows version and data version | ⏳ |
| E13 | Signature expiry date in Settings matches the store app | ⏳ |
| — | Widget shows data after adding it (App Group under re-signing) | ⏳ |

## 4. Feature flags
`smartSearch` (Foundation Models) — not built yet · `remoteRefresh` — P11.

## 5. Efficiency notes
- Parity suite passed first run; a mutation test (two one-character changes) was caught with exact first-divergence output.
