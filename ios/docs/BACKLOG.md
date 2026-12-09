# iOS backlog — work packages and defects (IOS-nnn)

Plan: `ios/docs/PLAN.md` §12 (work-package cards). Items move to *Done* with the commit.

| ID | Item | Phase | State |
|---|---|---|---|
| IOS-002 | Owner device proof: install, re-sign, widget App Group under the store's id rewriting (WP-0.4) | P0 | owner |
| IOS-004 | Share-sheet intent that accepts a web `?id=` link | P9 | open |
| IOS-006 | VoiceOver reading-order tests (`XCUIVoiceOverService`); fault-injection UI tests | P10 | open |
| IOS-008 | Device check: VoiceOver responsiveness on the full list and map (CI snapshots of 135 elements time out) | P10 | owner |
| IOS-009 | Adopt iOS 27 `reorderable()` for the shortlist (List `onMove` used today) | P7 | open |
| IOS-011 | Watch UI-test runner stability on `xcode-27` (retry budget 3; re-runs recorded in STATUS); drop the budget to 2 when runs are steady | CI | open |

## Done
- 2026-12-09 · IOS-010 Active filters pinned in a top safe-area bar (Dynamic Type audit flagged List-row text intermittently); 18 / 18 tests green.
- 2026-12-09 · CI economy: iOS docs-only changes skip the macOS gate and the release rebuild.
- 2026-12-09 · Quick Actions (Search · Shortlist · Map via the deep-link router) and `BGAppRefreshTask` re-arming the expiry reminder and widgets (IOS-007).
- 2026-12-09 · All 17 tests green incl. accessibility audits; UX fixes found by journeys: bottom search field activation, detail header as one VoiceOver heading, compare rows tinted as whole rows.
- 2026-12-09 · First green macOS run and first release 0.1.0 (137): build 0 errors / 0 warnings, 11 UI + unit tests incl. accessibility audits, IPA 1.42 MB with App Group entitlement, AltStore v2 source.
- 2026-12-09 · IOS-001 CI chain green (changes / ios-core / ios-app gates in Integrate, ios-release).
- 2026-12-09 · IOS-003 iOS 27 APIs verified from the exported SDK interfaces; adopted `.pickerStyle(.tabs)`, bottom-accessory compare tray.
- 2026-12-09 · IOS-005 Smart search (Labs) with vocabulary-constrained, re-validated proposals.
- 2026-12-09 · P2 core on Linux: models, strict decoding, scoring, parser, engine, facets/relaxers, Fuse-compatible fuzzy index, URL grammar, compare, clustering, persistence, key facts — 100 % parity.
