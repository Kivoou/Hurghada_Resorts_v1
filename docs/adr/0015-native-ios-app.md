# ADR-0015 — Native iOS app in `ios/` (amends ADR-0001)

**Status:** accepted (2026-12-08, owner's start instruction) · **Plan:** `ios/docs/PLAN.md` · supersedes the
"ship the web PWA only" clause of ADR-0001 (its module-boundary decisions stay in force for the web app)

## Context
ADR-0001 shipped only the web app because the repository had "no Xcode, no Apple SDK and no device". The owner
now wants a native app on their own iPhone 17 Pro Max, signed with a free Apple ID (7-day installs, no paid
programme), and still works from cloud chats on the iPhone (ADR-0014). Since then GitHub offers free macOS
runners with Xcode 27 for public repositories (label `xcode-27`), and the Ubuntu runner and the cloud container
both run Swift 6.4.3 on Linux — so the app can be authored in chats, compiled and tested in CI, and installed
on the phone.

## Decision
1. A native SwiftUI app lives in a self-contained top-level `ios/` folder with its own plan, status, backlog,
   runbook and ADRs (`ios/docs/`). The web app, data pipeline and their docs are unchanged.
2. **Shared seam, one direction.** An iOS-owned generator reads `src/data/` and imports the web domain modules
   read-only. Query-independent insights are precomputed with the web's own code; rule tables (lexicon,
   stopwords, prior, thresholds, filter groups, Fuse options) ship as data. Web modules expose those tables as
   named exports (behaviour-neutral). Query-dependent logic is ported to Swift and proven equal by golden
   parity fixtures generated from the JS engine.
3. **Integrate gains three jobs:** `changes` (which paths changed), `ios-core` (Linux: generator, guard,
   format, core tests and parity) when iOS, data, domain, tokens or schema change, and `ios-app` (macOS:
   build, unit, UI and accessibility tests, unsigned IPA) when iOS files change. `integrate` waits for them; a
   skipped job counts as passed. The required check on main stays `test`.
4. A new workflow `ios-release` builds an unsigned Release IPA from main and publishes it to one rolling GitHub
   release (`ios-latest`) with an AltStore-format source file. No schedule, no paid API (`CLAUDE.md` rule 10).
5. Installation: Xcode on a Mac (Path A) or AltStore/SideStore re-signing on the phone (Path B), both with the
   free Personal Team. Details in `ios/docs/PLAN.md` §8.4.

## Consequences
- Web/data chats: a data-only change adds the Linux `ios-core` job (≈ 3 min) to Integrate, never a macOS run.
  A new dataset field must be added to the Swift model or its ignore list (the strict-key test names the
  field). Changing an algorithm that iOS ports (parser, filters, sorters, match score, fuzzy search, compare,
  URL grammar) requires the Swift port in the same push, or a recorded deferral.
- The IPA in the public rolling release contains the same data as the public site; root risk #1 (platform terms)
  applies to it equally. Distribution beyond the owner's devices waits for WS-6.
- Free-account limits (7-day profiles, 3 apps, 10 App IDs, no iCloud/push/universal links) shape the app: user
  data stays on the device with backup/restore; an expiry banner and reminder cover the 7-day re-sign.
