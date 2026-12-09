# HRG Resorts — native iOS app

SwiftUI app for iPhone (iOS 27) that ranks the 135 beach resorts of the Hurghada–Safaga coast with the same data,
score and honesty rules as the web dashboard. Offline; nothing missing is guessed. Decision: `docs/adr/0015-native-ios-app.md`.

| Read | For |
|---|---|
| `ios/docs/PLAN.md` | the coding strategy (decisions, architecture, quality gates, roadmap) — extract sections with `ios/Tools/plan.sh` |
| `ios/docs/STATUS.md` | current state, gates, owner checklist |
| `ios/docs/BACKLOG.md` | open work (IOS items) |
| `ios/docs/RUNBOOK.md` | install on the iPhone (free Apple ID), weekly re-sign, recovery, troubleshooting |
| `ios/CLAUDE.md` | rules for every chat working here |

## Layout
`ios/App` (SwiftUI features) → `ios/Packages/ResortDesign` (design system) → `ios/Packages/ResortCore`
(Foundation-only logic: models, scoring, parser, engine, fuzzy search, links, persistence — builds and tests on Linux).
`ios/Widgets` (WidgetKit). `ios/Tools` (generators, guard, CI scripts). `ios/project.yml` is the Xcode project's
single source (XcodeGen); the `.xcodeproj` is generated.

## Commands
```bash
ios/Tools/setup_linux.sh
```
```bash
node ios/Tools/generate.mjs
```
```bash
ios/Tools/check.sh
```
On a Mac with Xcode 27: `ios/Tools/mac/bootstrap.sh`.
