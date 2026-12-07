# ADR-0001 — Web (PWA) path with directory modules plus a guard

**Status:** accepted · **Spec:** v4 §1, §9

## Context
Spec v4 described a native Swift 6.3 / SwiftUI target alongside the web app. It also proposed npm workspaces to isolate the layers: `domain`, `data`, `ui` and `features`.

## Decision
- **Ship the web PWA only.** The native appendix stays as reference: this repo has no Xcode, no Apple SDK and no device to test on.
- **Use plain directories instead of workspaces:** `src/domain`, `src/data`, `src/adapters`, `src/store`, `src/design`, `src/ui` and `src/features`.
- **Enforce the boundaries with `scripts/guard.mjs`** (`npm run guard`, run in CI before the unit tests):
  - `domain` stays pure: no React, state, motion or map libraries, and no imports from UI layers.
  - `ui` and `adapters` never import `features`.
  - Components contain no raw colour literals.
  - No deprecated APIs, and the viewport never blocks zoom.
  - `tokens.css` is current and passes contrast.

## Consequences
- We get the same isolation guarantee without restructuring the workspace, or the extra lockfile and install cost that workspaces bring.
- **Deviation from spec:** the spec recommended workspaces. The guard catches the same violations; a negative test confirmed it fails on a React import in `domain` and on an `rgb()` literal in `ui`.
