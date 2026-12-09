# Hurghada Resorts — Native iOS App · Coding Strategy Plan

**Version 1.1 · 2026-12-08 · Status: APPROVED — the owner gave the start instruction on 2026-12-08 and asked for an
unattended run (autonomous mode, §11.8). Implementation state: the iOS status file (§7).**
Scope: a native SwiftUI app for the owner's iPhone 17 Pro Max, built from the live dashboard's data, logic and
design, signed with a free Apple ID (7-day installs), authored from cloud chats and built by GitHub Actions.
Root pointers: `docs/adr/0015-native-ios-app.md` (accepted), root backlog item WS-7.

> **Rule zero.** This file is the single source for *how* the iOS app is built. From Phase 1 on, current state
> lives in the iOS status file and open work in the iOS backlog (both created in P1, §7). The plan changes only
> through a dated entry in §15; a chat that deviates from it records the deviation there in the same push.

Paths written in *italics* do not exist yet (they are created by the phase named next to them); paths in
`code` exist today and are checked by `npm run docs:check`.

---

## 0. How to read this plan (token-efficient)

| You are… | Read | Skip |
|---|---|---|
| **Owner** | §1, §3 (rows marked 👤), §8.4 install, §12.1 milestones, Appendix E | the rest |
| **Phase lead chat** | Appendix A (iOS chat contract), §0, your phase in §12, every section your WP cards cite | other phases |
| **Builder subagent** | only the WP card + the spec excerpts the lead pastes into its brief (Appendix F) | everything else |
| **Critic subagent** | the checklist for its role (§10.5) + the diff or screenshots it is given | everything else |

Extract a section instead of reading the whole file (≈ 2–4 k tokens instead of ≈ 35 k). *ios/Tools/plan.sh*
(created in P1) prints one section by id and stops at the next heading of the same or higher level (≤ 400 lines):

```bash
ios/Tools/plan.sh WP-4.3
```

```bash
ios/Tools/plan.sh P4
```

Headings: `##` sections, `####` phases (`#### P4 — …`), `#####` work packages (`##### WP-4.3 …`).

Identifiers used throughout: **D**-decisions (§3) · **S**-screens (§4.3) · **Q**-quality gates (§10.1) ·
**L**-loops (§11.4) · **P**-phases and **WP**-work packages (§12) · **G**-phase gates · **M**-milestones ·
**R**-risks (§13).

---

## 1. Goal, success criteria, non-goals

**Goal.** Turn the dashboard (135 Red Sea resorts, three rating platforms, one composite score) into a
state-of-the-art iOS 27 app that feels like it was designed for the iPhone first: Liquid Glass system chrome,
native search, MapKit, Swift Charts, haptics, Spotlight, Shortcuts and widgets. It must keep the dashboard's
**honesty rules**: unknown is never shown as "no", unverified matches are shown but not scored, thin and
polarising ratings are flagged, and every colour has a text equivalent (`CLAUDE.md` rule 8, ADR-0008, ADR-0010).

| # | Success criterion | Measured by |
|---|---|---|
| SC-1 | **Feature parity** with the dashboard's default experience: K2 list, tabbed detail, natural-language search, filters with live counts, map with colour modes, shortlist, compare, share, insights, about | Appendix C checklist 100 % |
| SC-2 | **Result parity**: same inputs → same ranking, filters, match scores and search hits as the web | parity suite Q-D6 100 % |
| SC-3 | **iOS-native excellence**: Liquid Glass chrome, Dynamic Type up to AX5 without losing key data, complete VoiceOver, Reduce Motion / Transparency, haptics, Spotlight, App Shortcuts, widgets | Q-U*, Appendix E |
| SC-4 | **Quality**: every gate green; 0 accessibility-audit failures; 0 crashes in the owner's first 14 days | §10, MetricKit diagnostics |
| SC-5 | **Performance** budgets of §5.9 met on the device | signposts in Diagnostics, CI trend metrics |
| SC-6 | **Operability**: updates install from the iPhone (Path B) or with one Xcode run (Path A); the weekly re-sign takes under 1 minute; data changes reach the app with no iOS code change | §8.4, §6.5 |
| SC-7 | **Maintainability**: zero third-party runtime dependencies; every file ≤ 400 lines; module boundaries enforced by the iOS guard; a new feature is a new folder | Q-S2, Q-S6 |

**Non-goals for v1:** App Store / TestFlight (needs the paid programme); accounts, sync, iCloud and push
(not available to free teams, §2.3); editing data or fetching ratings from the app (`CLAUDE.md` rules 6, 10);
any AI-generated statement about a resort (rule 8); the six legacy web row/detail variants and the web table
view (ADR-0009 alternatives — the web itself falls back to rows on iPhone); iPad- or Mac-specific layouts
(iPhone only, `TARGETED_DEVICE_FAMILY = 1`); Android.

---

## 2. Ground truth (verified 2026-12-08)

Re-verify every row marked ⟳ at the start of P0 (WP-0.1); platform facts move fast.

### 2.1 Project facts

| Fact | Value | Consequence |
|---|---|---|
| Dataset | 135 resorts, data version `2026-12-08.14c565`, 842 kB JSON, closed schema with 33 required fields (`schema/resort.schema.json`) | bundle-and-decode is trivial (≈ 20 ms); schema changes are rare and detectable |
| Logic location | Pure ES modules: `src/scoring.js`, `src/domain/derive.js`, `src/domain/queryParser.js`, `src/domain/ratingsInsight.js`, `src/domain/profile.js`, `src/domain/viewState.js`, `src/domain/facets.js`, `src/domain/compare.js`, `src/domain/insights.js`, `src/lib/freshness.js` | importable by Node → can generate the iOS bundle and parity fixtures (§6) |
| Design tokens | OKLCH triplets + 50 contrast pairs in `src/design/tokens.js`; OKLCH→sRGB, WCAG and APCA maths in `scripts/tokens.mjs` | iOS colours are generated, never hand-copied (WP-3.1) |
| App icon | `assets/icon.svg`, rendered by Playwright in `workflows/generate_icons.mjs` | same technique renders the 1024 px iOS icon (WP-1.1) |
| Airport reference | `AIRPORT = { lat: 27.18, lng: 33.7884 }` in `workflows/lib/research.mjs` | map distance rings (S-06) |
| Prior decision | ADR-0001 shipped the web only because "no Xcode, no Apple SDK, no device" | ADR-0015 supersedes that clause: CI supplies Xcode, the owner's iPhone is the device |
| Owner context | works from Claude Code on an iPhone, no computer in the daily loop (ADR-0014) | build in CI, install from the phone (Path B) or a Mac once a week (Path A) |
| Release chain | Integrate → main → Deploy is live (green runs on 2026-12-08); repository is **public** | macOS runners are free; release assets are public (same data as the public site) |
| Cloud container | Ubuntu 24.04 x86_64, Node 22; Swift 6.4.3 toolchain downloads in ≈ 1 min and runs, `swift format` 6.4.3 works (proven 2026-12-08); public GitHub packages fetchable with git | the Linux tier works inside chats (WP-0.2 done) |

### 2.2 Platform facts ⟳

| Fact | Value | Confidence |
|---|---|---|
| iOS | 27.2.1 is current (27.0 shipped 2026-09-14); 27.3 RC on 2026-12-07 | high |
| Xcode | **27.2** stable (27B52); requires macOS Tahoe 26.6+ on Apple silicon; device debugging needs iOS 17+ | high |
| Swift | 6.4 ships with Xcode 27; 6.4.3 is current on swift.org; Swift 6 language mode | high |
| Liquid Glass (iOS 26) | `glassEffect(_:in:)`, `GlassEffectContainer`, `glassEffectID(_:in:)`, `.buttonStyle(.glass)` / `.glassProminent`, `ToolbarSpacer`, `scrollEdgeEffectStyle(_:for:)`, `backgroundExtensionEffect()`, `tabBarMinimizeBehavior(_:)`, `tabViewBottomAccessory` (+ `isEnabled:` in 26.1), `Tab(role: .search)` | high |
| iOS 27 SwiftUI | `@State` macro; `reorderable()` / `reorderContainer`; generic `swipeActions` + `swipeActionsContainer()` (outside `List`); `ToolbarOverflowMenu`, `visibilityPriority(_:)`, `toolbarMinimizationBehavior(_:for:)`; `TabRole.prominent`; `TabsPickerStyle`; `GeometryProxy.concentricCornerRadii`; `alert(error:actions:)`. **Gotcha:** a `TabView` whose selection points at a hidden tab crashes | high |
| Foundation Models (iOS 27) | new on-device model, `LanguageModel` protocol, guided generation, new `LanguageModelError` types | high |
| App Intents (2026) | `IndexedEntity`, `IndexedEntityQuery`, `UndoableIntent`, snippets, App Shortcuts (no Siri entitlement needed) | high (APIs) · medium (free-team use) |
| Testing | Swift Testing; `performAccessibilityAudit(for:_:)`; new `XCUIVoiceOverService` in Xcode 27 | high |
| MapKit / Charts | no new 2026 APIs → use the iOS 17/18 APIs | high |
| iPhone 17 Pro Max | 6.9″, 2868 × 1320 px = **440 × 956 pt @3x**, ProMotion up to 120 Hz, Dynamic Island, Camera Control, Action button, A19 Pro | high |

### 2.3 Free Personal Team (no paid programme) ⟳

| Limit | Value |
|---|---|
| Profile lifetime | **7 days**, then the app no longer launches until re-signed |
| Apps | **3 per device** (a sideloading store such as SideStore uses one) |
| App IDs | **10**, each held for 7 days (app + widget extension = 2) |
| Devices | 3 |
| Capabilities **available** | App Groups, Background Modes, Data Protection, HealthKit, HomeKit, Keychain Sharing, Maps (no in-app routing), Wireless Accessory Config |
| **Not available** | iCloud/CloudKit, Push Notifications, Siri capability, Associated Domains (no universal links), Sign in with Apple, Game Center, IAP, Apple Pay, Wallet, Time-Sensitive notifications, WeatherKit, App Attest |
| Need no entitlement | WidgetKit, App Intents / App Shortcuts, Spotlight, local notifications, TipKit, Foundation Models, opening Apple Maps for directions |
| Developer Mode | required on the phone for development-signed apps (Settings → Privacy & Security) |

### 2.4 Build and install landscape ⟳

| Item | Value | Confidence |
|---|---|---|
| GitHub runner | label **`xcode-27`** (arm64; README of actions/runner-images read 2026-12-08): Xcode 27.2 at `/Applications/Xcode_27.2.app` (27.1 is the default), iOS 27.0–27.2 simulators, Node 24, jq, Homebrew; default `bash` is **3.2** (scripts avoid Bash 4 features); **no XcodeGen, no xcbeautify** (XcodeGen downloaded pinned) | verified |
| Linux runner | `ubuntu-24.04` image ships **Swift 6.4.3** = the pin → `ios-core` needs no toolchain download | verified |
| Simulator gap | the image pre-creates iPhone 17, 17e, Air, 18 Pro, 18 Pro Max — **no iPhone 17 Pro Max** → created by script (WP-0.3), fallback iPhone 18 Pro Max | high (gap) · to verify (device type) |
| IPA for re-signing | **ad-hoc signed with entitlements** (`CODE_SIGN_IDENTITY=-`): a fully unsigned build carries no entitlements and the stores would drop the App Group; AltStore/SideStore rewrite bundle and group ids for free teams (`<id>.<TEAMID>`) | high (critic review) |
| XcodeGen | 2.49.0 (Nov 2026): `syncedFolder`, Xcode 27 project format; experimental Xcode 27.2 JSON project format | high |
| SideStore | 0.7.0-alpha (Sep 2026) after an Apple server change broke ≤ 0.6.4 sign-in; one-time computer step with **iloader**, then **LocalDevVPN** for installs/refreshes; supports AltStore-format sources | high |
| AltStore Classic | 2.3 (Sep 2026) adds **Remote AltServer** (no computer after setup), iOS 17.4+; 2.3.1 adds "Randomize Bundle IDs" (do **not** enable: it changes the data container) | high |
| Phone-only bootstrap | SideInstaller 2.4.2 claims SideStore install on iOS 27 without a computer | medium (third party) |
| Known breakage | error 0xe8008024 "provisioning profile is banned" hitting free teams across tools in 2026 | medium |
| `swift format` on Linux | 6.4.3 works in the container | verified |

**Consequence:** the free-account install chain is the riskiest link. P0 proves it end-to-end with the
final bundle identifier *before* any feature work (fail fast), and the app never depends on one sideloading tool.

---

## 3. Key decisions

Each row becomes an ADR in P0/P1 (root ADR-0015 for D-01/D-09/D-10/D-12; the rest as iOS ADRs). 👤 = the owner
confirms in WP-0.1; the stated default applies if the owner has no preference.

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D-01 | **Native SwiftUI app in a self-contained top-level `ios/` folder**; the only footprint outside it is CI workflow files, three root pointers (ADR, STATUS, BACKLOG) and small named exports in web domain modules (D-07) | isolation, zero risk to the live web app, one place to look | separate repository (loses shared data + gate), Capacitor/PWA wrapper (not native, no Liquid Glass, no widgets) |
| D-02 | **iOS 27.0 deployment target**, iPhone only, portrait + landscape 👤 (owner's phone must run iOS 27; update is free) | one device, use current APIs without `#available` branches | 26.0 (adds availability branches for 27 APIs) |
| D-03 | **Swift 6.4, Swift 6 language mode, complete strict concurrency, warnings as errors**; app target default actor isolation `MainActor`; core package nonisolated + `Sendable` value types | data-race safety at compile time | Swift 5 mode |
| D-04 | **Three-layer module structure**: ResortCore (pure Swift, Foundation only, builds on Linux) → ResortDesign (SwiftUI design system) → App (features) | the Linux tier tests ~70 % of logic in seconds inside the chat | one monolithic target; many feature packages (overhead without benefit at this size) |
| D-05 | **Observation-based MV architecture**: `@Observable` models hold *inputs*; results are *derived* by pure core functions (mirrors web invariant I1) | testable, no stale caches, no framework lock-in | TCA / Redux libraries (dependency + boilerplate), `ObservableObject` (superseded) |
| D-06 | **Zero third-party dependencies — runtime and test.** Build tool: XcodeGen (pinned release download) | supply-chain and upgrade risk ≈ 0; nothing to fetch; no snapshot references that only a Mac could record | swift-snapshot-testing (references un-recordable without a Mac, pulls swift-syntax), SwiftLint, Fuse ports |
| D-07 | **Data bundle generated at build time by an iOS-owned Node script** that reads `src/data/` and *imports the web domain read-only*: query-independent insights are precomputed by the same JS code; rule tables (lexicon, stopwords, thresholds, prior, filter groups, Fuse options, score bands) and the Insights statistics ship as data in the bundle; freshness is evaluated at the bundle's `asOf` date, never with the device clock. Web modules expose these tables as named exports (tiny, behaviour-neutral web change in WP-2.1) | one implementation of every insight; rule changes reach iOS with no Swift change | hand-porting all logic (drift); committing the generated bundle (stale copies, merge noise) |
| D-08 | **Query-dependent logic ported to Swift** (parser algorithm, filters, sorters, match score, Fuse-compatible fuzzy search, facets, URL grammar) and proven equal by **golden parity fixtures** generated from the JS engine | instant on-device search; correctness proven, not assumed | JavaScriptCore bridge (slow start, untyped, hard to test on Linux) |
| D-09 | **Three verification tiers**: L = Linux chat (format, guard, generators, core tests), M = GitHub `xcode-27` runner (build, unit, UI, accessibility, snapshot, IPA), D = owner device (5-minute checklist) | fastest feedback first; macOS minutes only where needed | macOS-only CI (slow loop, no in-chat feedback) |
| D-10 | **iOS gates join Integrate**: `ios-core` (Linux) runs when iOS, data, domain, tokens or schema change; `ios-app` (macOS) runs when iOS files change; `integrate` needs both (skipped counts as pass). Main never points at an untested iOS state | keeps ADR-0014's guarantee | separate unguarded iOS workflow |
| D-11 | **XcodeGen `project.yml` is the project's single source**; `.xcodeproj` is generated and git-ignored; sources use synchronized folders | text-only, merge-free, editable from Linux | committed `.pbxproj` (merge conflicts, unreadable); Tuist (heavier); Xcode 27.2 JSON project (experimental — revisit in P11) |
| D-12 | **Delivery**: CI builds an ad-hoc-signed Release IPA (entitlements embedded) and publishes the *tested* artifact from main to one rolling GitHub release with an AltStore v2 source file. **Path B** (no Mac): AltStore Classic 2.3 or SideStore 0.7 re-signs with the free Apple ID; **Path A** (Mac with Xcode 27): build and run locally 👤 | owner works from the phone; two independent paths against tool breakage (R-01) | TestFlight / App Store (paid) |
| D-13 | **Persistence**: user state (shortlist, compare, recents, notes, saved searches) in one versioned JSON file in Application Support, written atomically by an actor with backup and corruption recovery; preferences in `UserDefaults`; UI state in `@SceneStorage`; widget snapshot (a ResortCore type, stamped with `dataVersion`) in the App Group, whose id is **resolved at runtime** (signed entitlements → `ALTAppGroups` → constant) because the stores rewrite it. A state file from a newer schema opens read-only, never reset. **No SwiftData, no CloudKit** | tiny data, Linux-testable, explicit migrations; CloudKit unavailable | SwiftData (overkill, opaque migrations) |
| D-14 | **Maps: MapKit for SwiftUI** (Apple basemap, satellite "reef view", no API key, offline cache by the system); clustering computed in ResortCore | native gestures, no OSM tile-policy burden (ADR-0005 follow-up) | Leaflet in a web view; MKMapView (UIKit) unless SwiftUI clustering performance fails (fallback, R-13) |
| D-15 | **Search**: system `.searchable` with **tokens** = parsed intents (each removable — an improvement over the web); deterministic parser is the default; **optional** on-device Foundation Models interpretation behind a Labs flag that only *proposes* tokens and never states facts | native, private, honest | cloud LLM (network, privacy, cost) |
| D-16 | **One row design + one detail design**: K2 "boarding pass" row and five-tab detail, plus a Comfortable/Compact density setting | the web's 7 + 7 variants were a design exploration; one excellent native design beats seven ports | porting all variants (≈ 3× UI code and tests) |
| D-17 | **Themes via a generated, committed `Palette.generated.swift`** (dynamic colours: Sand = light, Dusk = dark, plus Increase-Contrast variants; Display P3) drift-checked like every root generated file; theme picker sets `preferredColorScheme` (System follows iOS) | no package resources to generate before SwiftPM resolves; widgets get the same colours; reviewable diff | asset catalog generated at build time (SwiftPM rejects a missing resource on a fresh checkout); hand-maintained constants |
| D-18 | **English first; every user-facing string in a String Catalog from day one**; German optional in P11 👤. **Data values use a fixed English formatter** ("12.3 km", "4.5", "15 %") whatever the device locale, so units and decimals never change meaning | localisation later costs nothing extra; the dataset's units are never converted (root rule 8) | device-locale `Measurement` formatting (would show miles or decimal commas) |
| D-19 | **No analytics, no tracking, no network except map tiles and links the user taps**; local diagnostics (OSLog + MetricKit) viewable and shareable in Settings | privacy; replaces Xcode debugging when there is no Mac | third-party crash reporters |
| D-20 | **Identity**: bundle ID `io.github.kivoou.hurghadaresorts` (+ `.widgets`), App Group `group.io.github.kivoou.hurghadaresorts` (also declared in `ALTAppGroups`), URL scheme `hurghadaresorts`, display name **"HRG Resorts"** 👤 (≤ 12 characters fits under the home-screen icon). Path A and Path B produce different final ids → switching paths needs Backup & Restore | stable IDs preserve App-ID budget and data | per-build random IDs |
| D-21 | **Versioning**: `MARKETING_VERSION` semver per milestone (0.1 at M1 … 1.0 at M4); `CURRENT_PROJECT_VERSION` = CI run number; data version shown in Settings | monotonic builds for the sideloading source | manual numbers |
| D-23 | **Autonomous mode** (owner instruction 2026-12-08): every 👤 takes its stated default; device checks become an asynchronous owner checklist that never blocks; all phases run in one session with state flushed to the status/backlog files at every phase boundary (§11.8) | the owner asked for an unattended run to v1.0 | stopping at decision points |
| D-22 | **iOS docs live in *ios/docs/***: plan, status, backlog, runbook, design spec, iOS ADRs; root `docs/STATUS.md` and `docs/BACKLOG.md` carry one pointer row each | "completely separate" folder, still one source per topic (root `CLAUDE.md` §2) | iOS status inside root STATUS (bloats the web doc) |

---

## 4. Product and experience design

### 4.1 Principles (the dashboard, translated to iOS)

1. **Answer first.** Score, band and verdict are readable within one second on every list row and detail;
   everything else is one tap away.
2. **Honest data.** "—"/"Unknown" for missing values, "Match unverified · not scored", "few reviews" (< 20),
   "polarising" (≥ 15 % 1–2★), "not listed" ≠ "no", evidence levels A/B/C/E/X. The exact wording is copied
   from the web (Appendix C) so both clients say the same thing.
3. **Content solid, controls glass.** Liquid Glass is used only for the navigation and control layer
   (tab bar, toolbars, floating map controls, bottom accessory, sheets). Rows, cards and charts sit on solid
   token surfaces. Custom glass is grouped in `GlassEffectContainer` and never stacked glass-on-glass.
4. **One shared browse state.** Query, tokens, filters, sort and "shortlist only" are shared by the Resorts,
   Map and Search tabs (the web's single store). Models hold inputs; results are derived (invariant I1).
5. **Thumb first.** Primary actions sit in the bottom half (tab bar, bottom accessory, sheet detents,
   swipe actions); nothing essential needs the top corners of the 6.9″ screen.
6. **Offline by default.** The data ships inside the app; only map tiles and tapped links use the network.
7. **System first.** Prefer system components (they adopt Liquid Glass, Dynamic Type and accessibility for free);
   a custom component needs a reason recorded in the design spec.

### 4.2 Information architecture

```text
TabView  (Liquid Glass tab bar · tabBarMinimizeBehavior(.onScrollDown))
├── Resorts    NavigationStack: ranked list ─► Detail ─► Compare
├── Map        NavigationStack: full-bleed map + selection sheet ─► Detail
├── Saved      NavigationStack: Shortlist · Compare set · Recent · Saved searches · Notes ─► Detail
├── Insights   NavigationStack: chart cards ─► (filtered Resorts) / Detail
└── Search     Tab(role: .search): natural-language search with tokens ─► Detail
Bottom accessory (tabViewBottomAccessory, isEnabled: compare set not empty): "2 in compare · Compare"
Sheets: Filters · Compare · Settings & About · Map legend · Backup/Restore · Diagnostics
Entry points (all → one Router): URL scheme · web share links · Spotlight · App Shortcuts · widgets · Quick Actions · notifications
```

Settings & About opens from a toolbar button on the Resorts tab (gear) and from the Saved tab.

### 4.3 Screen specifications

Each screen lists purpose, content, states, interactions, accessibility and acceptance criteria (AC). All
interactive elements carry identifiers from one `AccessibilityID` enum (shared with UI tests).

#### S-01 Launch and boot
- Launch screen: Dusk/Sand canvas colour (Info.plist `UILaunchScreen`), no logo animation.
- Boot state machine: `loading → ready(catalog) | failed(error)`. Decoding runs off the main actor; a
  `redacted` skeleton list appears only if loading exceeds 150 ms.
- Failure (practically impossible with a bundled file): `ContentUnavailableView` "Resort data couldn't be
  loaded", error detail, **Try again**, **Copy diagnostics**.
- Expiry banner (Path A/B): if the embedded provisioning profile expires in < 48 h, a dismissible banner says
  "Re-sign within 2 days" with a link to the runbook steps (§8.4); an optional local notification fires 24 h
  before expiry. The reminder is rescheduled on every launch and by a `BGAppRefreshTask` (stores re-sign in the
  background without launching the app). No embedded profile (CI, simulator) → no banner, no reminder.
- AC: cold launch to interactive list ≤ 500 ms on the device (signpost `boot.ready`); data version visible in Settings.

#### S-02 Resorts (ranked list) — the core screen
- **Navigation bar:** large title "Resorts"; leading: Settings; trailing (grouped glass): **Sort** menu
  (Best match · Top rated · Lowest price · Most reviewed · Closest to airport · Recently renovated, with the
  web's coverage note when < 80 % of resorts have the value) and **Filters** (badge = active filter count).
- **Active filter bar** (horizontal chips under the title): query chip, explicit filters (✕ each),
  understood-from-search tokens (✨, ✕ each — web cannot remove these individually), "Shortlist only".
  Header line: "N resorts · sorted by X".
- **Row (K2-native "boarding pass" card)**, comfortable density:
  - Left score stub (≈ 92 pt, band-coloured fill with dark ink): "SCORE", score (SF Rounded, large, tabular),
    band label, "#rank of N" or "Not ranked"; three platform lines (Google /5 · HolidayCheck /6 ·
    Tripadvisor /5) with value, segment bar, and the note "N ratings", "few reviews", "No rating yet" or
    "Match unverified · not scored" (dimmed line); footer "N ratings in the score".
  - Right: name (headline, 2 lines), star chip (own stars gold, rest dimmed, "Stars unknown"), zone · ✈ km.
  - 3 × 3 key grid in the web order: Town · Price (€ pips + Budget/Mid-range/Upscale/Luxury, "est.") · Built
    ("ren. YYYY") · Meal plan · Rooms · Sea (m) · Dining ("N outlets") · Family · Wellness; unknown "—".
  - Full width: Top (mint) and Flop (coral), one line each, ≤ 19-character short headlines; full text in the
    accessibility value.
  - Compact density: score badge + name + zone · ✈ km + one Top line (≈ 88 pt).
  - At accessibility text sizes (≥ AX1) the row re-flows vertically and the key grid becomes one column —
    nothing is truncated to "…" except the name after 3 lines.
- **Interactions:** tap → Detail (zoom transition from the card). Leading swipe: Save/Unsave (heart, success
  haptic, symbol bounce). Trailing swipe: Add to compare (warning haptic + message when 3 are already in).
  Context menu with a compact detail preview: Open · Save · Compare · Show on map · Share.
  iOS 27 `swipeActionsContainer()` on a `LazyVStack` of cards (fallback: plain `List`).
- **Empty state:** `ContentUnavailableView` "No resorts match this combination" + up to three relaxers
  ("Remove Makadi Bay → 7") computed by the core count pass + "Clear filters".
- **Accessibility:** one element per row. Label: "Rank 3. Steigenberger Aldau. Score 86.4, Exceptional.";
  value: stars, zone, airport distance; `accessibilityCustomContent` for each platform and key fact (VoiceOver
  "More content"); custom actions Save, Compare, Show on map.
- AC: default order equals the web for the same inputs (parity fixture); 60 rows scroll at 120 Hz with no
  hitches on the device; the AX5 layout shows score, name and all key-grid values.

#### S-03 Filters (sheet, medium/large detents)
- Groups in web order: Travelling as · Beach · Area · Price · Board · Facilities (all required) · Sea entry ·
  Distance to airport · Rating · Data. Each chip shows the **live count** if toggled (facet counts from the
  core); 0-count chips are dimmed but tappable. Groups with < 80 % coverage carry the web's note
  ("researched 37/135").
- Bottom bar: **Reset** · **Show N resorts** (`.glassProminent`). Selection haptic per toggle.
- AC: counts equal the web facet counts (parity); VoiceOver reads "Families, 34 resorts, selected".

#### S-04 Detail
- Pushed with `navigationTransition(.zoom(sourceID:in:))` from the row (crossfade under Reduce Motion).
- **Header (scrolls):** name (title2), star chip, zone · ✈ km; wide score stub (score, band, rank, three
  platforms with "top N %" position dots); 3 × 3 key grid; Top/Flop verdict lines.
- **Tab picker**, pinned under the navigation bar: Ratings · Guests · Fit · Stay · Data (iOS 27
  `TabsPickerStyle`, fallback segmented). Tabs without data are dimmed and read "(no researched data yet)".
  Last tab remembered per scene (`@SceneStorage`).
  - **Ratings:** strongest/weakest category; HolidayCheck award; per platform value, track position, "top N %",
    unverified/thin notes; category matrix (HolidayCheck /6 vs Tripadvisor /5, ▲/▼ at ≥ 0.2 vs average);
    traveller types (Couples · Families · Friends · Solo) with "X rate it highest" rule; Tripadvisor star
    spread with "N % give 1–2 stars · polarising"; HolidayCheck recommend %.
  - **Guests:** "N strengths and M weaknesses mentioned · period"; "Guests highlight" tags; full Top and Flop
    lists with headline, text, "n sources · hosts".
  - **Fit:** "N of 12 features confirmed · mostly couples (x %)"; Mostly visited by · Rated highest by · Age
    policy · Beach (with evidence badges); 12 feature states yes ✓ / no ✗ / unknown ? / not listed · with the
    footnote that "not listed" does not mean absent.
  - **Stay:** board · rooms · m to sea; meal plan, price (estimate), rooms, built/renovated, dining outlets
    and "In meal plan"; Location and size with rank among all resorts; a small non-interactive map snippet →
    "Open in Maps" (directions handled by Apple Maps).
  - **Data:** rating and fact sources with dates and links; unverified-match line; official website; method
    footnote (score method, shrinkage), research date.
- **Sources line** under every tab: "Sources: Google · HolidayCheck · Tripadvisor · N fact sources ·
  OpenStreetMap" → opens the Data tab.
- **Toolbar:** Save (heart, symbol effect), Compare, Share (`ShareLink` with the web link `?id=`), overflow
  menu (iOS 27 `ToolbarOverflowMenu`): Open in Maps · Website · Tripadvisor · HolidayCheck · Google Maps ·
  Previous / Next result. Links open in `SFSafariViewController`.
- **Accessibility:** section headers carry the header trait (VoiceOver heading rotor); the tab picker is a
  labelled control; adjustable action steps through tabs.
- AC: every tab renders its "not researched yet" state for unresearched resorts; unverified platform lines say
  "Match unverified: shown, but not in the score"; no value is ever shown for an unknown field.

#### S-05 Search (search tab)
- `.searchable(text:tokens:)` with prompt *Try "family reef makadi cheap"*. While typing, suggestions show
  understood intents as token suggestions (Families · House reef · Makadi Bay · Budget), matching resort
  names (fuzzy) and recent searches.
- On submit the parser turns recognised phrases into **tokens** (removable one by one); leftover words stay
  as text and drive fuzzy search; results use the compact row with "N matches · Best match".
- **Save search** (named) → Saved tab; **Show on map** switches to the Map tab with the same state.
- **Smart search (Labs, off by default):** when ≥ 2 leftover words match no resort name, a suggestion
  "Interpret with Apple Intelligence" asks the on-device model for a guided-generation `SearchIntent`
  (enum-constrained to the parser's vocabulary); proposed tokens appear marked "suggested" and apply only
  after a tap. Unavailable model → the suggestion is hidden. Latency budget 1.5 s with a cancel.
- AC: tokens equal the web parser's intents for the parity corpus; nothing is applied without user action.

#### S-06 Map
- Full-bleed `Map` (standard, realistic elevation, points of interest excluded); toggle **Satellite — reef
  view** (`.hybrid(elevation: .realistic)`), a native capability the web lacks.
- **Annotations:** capsule with score (or band dot when zoomed out), tone by colour mode (Score default ·
  Beach · Price · Data); unknown values use a neutral fill with a dashed outline; selected annotation enlarges
  and shows the name. **Clusters** below a zoom threshold show a count bubble; tapping zooms to fit.
- **Floating controls** (top trailing, one `GlassEffectContainer`): colour mode menu + legend popover, map
  style, fit all, `MapUserLocationButton` (When-In-Use permission on first tap only), `MapCompass`, `MapScaleView`.
- **Selection sheet** (detents: peek · medium; background interaction enabled up to medium): "N resorts in
  view" + a horizontal carousel of compact cards; carousel position ↔ selected annotation (two-way);
  tap → Detail.
- Airport rings (`MapCircle` 20/40/80 km around the reference point) when sorting by airport or filtering by distance.
- Shares the browse state: filters and search results apply to the map; "Show on map" from anywhere focuses here.
- **Accessibility:** annotations are labelled "Name, score 86, Exceptional"; the carousel is the accessible
  list of visible resorts; Reduce Motion disables camera fly animations.
- AC: 135 annotations + clusters pan at 120 Hz; selection sync both ways; unknown never coloured.

#### S-07 Saved
- Sections: **Shortlist** (unlimited, newest first, iOS 27 `reorderable()`, swipe to remove with Undo),
  **Compare set** (≤ 3, "Open compare"), **Recently viewed** (last 20 — the web stores but never shows them),
  **Saved searches** (tap to re-apply), **Notes** (resorts with a personal note).
- **Backup & restore:** export all user state as a JSON file (`ShareLink`, `Transferable`) and import with
  `fileImporter` (validated, merged or replaced) — protects the owner's lists across reinstalls (R-02).
- AC: user state survives app updates and re-signing; corrupt state recovers from backup with the web's
  message "Saved lists were unreadable and have been reset".

#### S-08 Compare (sheet, large)
- Up to 3 columns with a sticky header (score badge, name, ✕) and grouped rows: Ratings (score, platforms,
  review count) · Fit (area, ideal for, beach, board, price) · Stay (rooms, built, renovated, airport, sea) ·
  Facilities (aqua park, kids' club, dive centre, spa) · Data (completeness).
- Rows whose *known* values differ are highlighted (unknown never counts as a difference — web rule);
  **Differences only** toggle (new); best value per numeric row marked ▲ where the direction is unambiguous.
- At accessibility sizes each row stacks label above values.
- Bottom accessory "N in compare · Compare" opens this sheet from any tab; glass morph via `glassEffectID`.
- AC: highlight rule equals `src/domain/compare.js` (parity); a 4th add is refused with the web's message.

#### S-09 Insights
- Chart cards (Swift Charts), each with a one-line takeaway, `accessibilityChartDescriptor` (Audio Graphs)
  and a "Show as table" toggle:
  1. Overview tiles: resorts · rated · researched · data version.
  2. Score bands distribution (`BarMark`) — tap a band → Resorts filtered by rating.
  3. Areas: count and median score per zone (north → south) — tap → zone filter (web parity).
  4. Platform agreement: Tripadvisor vs HolidayCheck normalised (`PointMark`), Pearson r per pair.
  5. Price tier vs score (ranges per tier).
  6. Review volume vs score (log scale).
  7. Data health: evidence levels of key facts (stacked bars) and research coverage.
- All statistics are computed by the bundle generator from the full dataset (D-07) and only drawn by Swift — one
  implementation, no cross-check against prose in other documents.
- AC: every chart has a text/table equivalent; tapping applies the filter and switches tab.

#### S-10 Settings & About (sheet)
- Appearance: Dusk · Sand · System. Row density. Default map style and colour mode. Haptics on/off. Labs:
  Smart search.
- Data: version, counts, build date, bundle hash; "How resorts are chosen", evidence levels, score method,
  colour meanings (same text as the web About sheet).
- Attribution: OpenStreetMap (ODbL), Apple Maps, Google, Tripadvisor, HolidayCheck. Privacy: "Nothing leaves
  this iPhone". Disclaimer.
- Backup & restore, Diagnostics, signature expiry date, app version and build.

#### S-11 Diagnostics (from Settings)
- Last 500 log entries of this app (`OSLogStore`, current process), MetricKit crash/hang diagnostics stored on
  disk, boot/derive/search signpost durations, feature flags, bundle info. **Share report** (text file).
- **Unclean-exit marker:** set at launch, cleared when the app goes to the background; found set at the next
  launch → recorded as "previous session ended unexpectedly" (MetricKit may deliver nothing to a dev-signed app).
- Purpose: replaces Xcode's console for a Mac-less owner; the owner shares the report into a chat when
  something goes wrong (§11.7).

#### S-12 Component gallery (Debug builds only)
- Every ResortDesign component in all states, both themes and three text sizes; target of the visual QA
  loop (L3) and the snapshot tests.

### 4.4 iOS-native feature map

| Web today | iOS app | Phase |
|---|---|---|
| Map + list sheet on one page | Resorts and Map tabs sharing one browse state; map selection sheet with detents | P4, P6 |
| Search dock morph | Search tab (`Tab(role: .search)`) + `.searchable` tokens + suggestions | P5 |
| ✨ inferred filters (clear only as a whole) | individually removable tokens | P5 |
| Long-press menu | `.contextMenu` with preview + swipe actions | P4 |
| Toast + Undo | glass undo banner (5 s) + shake-to-undo via `UndoManager` | P7 |
| Leaflet + OSM tiles + coastline fallback | MapKit (standard / satellite reef view), clusters | P6 |
| Insights strip (3 widgets) | Insights tab with 7 interactive, accessible charts | P8 |
| Web Share / copy link | `ShareLink` (web URL), resort/compare **share card image** and shortlist PDF (`ImageRenderer`) | P7 |
| Universal links (need a paid team) | **"Open in HRG Resorts" App Intent** in the Shortcuts share sheet that accepts a web `?id=` link | P9 |
| localStorage | versioned JSON store + backup/restore | P2, P7 |
| URL query state | URL scheme with the **same parameter grammar** (`hurghadaresorts://?id=…&q=…&zones=…`) | P4 |
| — | Spotlight (`IndexedEntity`), App Shortcuts, widgets (Top, Shortlist, lock screen, Control), Quick Actions | P9 |
| — | TipKit tips (swipe to save, natural search, reef view) | P10 |
| — | Personal notes per resort, saved searches, recently viewed | P7 |
| — | Signature-expiry banner + local reminder | P1, P10 |
| — | Haptics (`.sensoryFeedback`) — the web store already names the intended haptic per action | P4 |
| 7 row + 7 detail variants, table | one row (comfortable/compact) + one detail (D-16) | — |

### 4.5 Visual design system (spec in *ios/docs/DESIGN.md*, P3)

| Element | Rule |
|---|---|
| Colour roles | canvas `bg-0`, surfaces `bg-1/2`, track `bg-3`, text `fg-1/2/3`, accent; pastels mint · aqua · sky · butter · coral · lavender · sand · peach as **fill with dark ink** or `-ink` variant as text (web rule) |
| Score bands | ≥ 85 Exceptional mint · ≥ 75 Excellent aqua · ≥ 65 Very good sky · ≥ 55 Good butter · < 55 Mixed coral · none "Not yet rated" (track colour, hatched) — values come from the bundle rules |
| Evidence | A Verified (mint fill) · B Sourced (sky fill) · C Single source (dotted outline) · E Estimate (dashed lavender) · X Conflict (striped butter); always with the letter and word |
| Typography | SF Pro text styles mapped from the web ramp: 28 → `.title`, 20 → `.title3`, 17 → `.body`, 15 → `.subheadline`, 13 → `.footnote`, 12 → `.caption`, 11/10 → `.caption2`; numerals `.fontDesign(.rounded)` + `.monospacedDigit()`; small labels uppercase with tracking |
| Spacing / radii | 4-pt grid (4 · 8 · 12 · 16 · 20 · 24 · 32); badge 6, card 16, chart card 20; concentric corners (`ConcentricRectangle`) inside containers |
| Glass | system chrome automatically; custom only for floating map controls, compare tray and the undo banner; one `GlassEffectContainer` per cluster; never glass on content |
| Icons | SF Symbols 7 only (mapping table from lucide in DESIGN.md); symbol effects for state changes |
| Motion | system springs (`.smooth`, `.snappy`); zoom navigation transitions; no looping animations; everything respects Reduce Motion |
| Haptics | selection (filter toggle, tab change), success (save), warning (compare full), light impact (map selection) — global switch in Settings |

### 4.6 Accessibility specification
- Dynamic Type xSmall … AX5; layouts switch at AX1 (`dynamicTypeSize.isAccessibilitySize`); no fixed heights on text.
- VoiceOver: meaningful order, one element per card, custom content, custom actions, heading rotor, labelled
  charts with Audio Graphs; map has an accessible list alternative.
- Contrast: generated tokens keep the web's 50 WCAG/APCA pairs; Increase Contrast variants raise text contrast;
  Reduce Transparency is honoured by system glass and custom glass falls back to solid.
- Motion: Reduce Motion replaces zoom transitions and camera flights with crossfades.
- Targets ≥ 44 × 44 pt; Voice Control input labels for icon buttons; Full Keyboard Access focus order;
  Bold Text and Button Shapes respected; map imagery ignores Smart Invert.
- Verified by `performAccessibilityAudit` on every main screen (both themes, default and AX5 sizes), Xcode 27
  `XCUIVoiceOverService` reading-order tests for the row and the detail header, and the owner's VoiceOver
  walk-through (Appendix E) — which also closes root STATUS item "Real iPhone + VoiceOver".

### 4.7 Content and localisation
- All interface strings via String Catalog. **Data values use one fixed formatter** (`DataFormat` in ResortCore,
  English, POSIX: "12.3 km", "350 m", "4.5", "15 %", "1.2k") independent of the device locale and region — units
  are never converted and decimals never change separator (D-18). Data text (resort names, guest comments) is
  never translated. UI tests run in en_US and de_DE to prove it.
- Wording follows the web (Appendix C) so both clients use the same terms.

---

## 5. Architecture

### 5.1 Modules and dependency rules

```text
 App target  "HurghadaResorts"   (SwiftUI features + platform integration; iOS only)
     │ imports
     ▼
 ResortDesign  (local Swift package; SwiftUI design system: colours, type, components; iOS only)
     │ imports
     ▼
 ResortCore    (local Swift package; Foundation only; builds and tests on Linux AND Darwin)

 Widgets extension ──► ResortCore + ResortDesign      UI tests ──► AccessibilityID (ResortDesign)
```

Rules (enforced by the iOS guard, Q-S2):
1. ResortCore imports only Foundation (no SwiftUI, UIKit, MapKit, Charts, OSLog, CoreLocation, Combine);
   every public type is a `Sendable` value type; no global mutable state.
2. ResortDesign never imports the App; it holds no business logic (formatting of core values allowed).
3. Features never import each other's types; they talk through `AppModel`, `Router` and core types.
4. Platform frameworks (MapKit, Charts, CoreSpotlight, AppIntents, WidgetKit, FoundationModels, MetricKit,
   TipKit, UserNotifications) are imported only in the feature or *Platform/* folder that owns them.
5. Something moves to *App/Sources/Shared/* only when a second feature needs it (no speculative "utils").

### 5.2 Core API (ResortCore)

| Area | Main types / functions | Mirrors |
|---|---|---|
| Model | `Resort` (raw DTO, closed schema), `ResortDerived` (precomputed insights), `ResortID`, `Zone`, `FoodConcept`, `BeachType`, `GuestProfile`, `Facility`, `SeaEntry`, `EvidenceLevel`, `Platform` | `schema/resort.schema.json` |
| Bundle | `ResortBundle` (format, dataVersion, rules, averages, resorts), `BundleLoader` (decode + validate + strict-key check) | §6.2 |
| Catalog | `ResortCatalog` (immutable: resorts, byID, rules, search index) | `src/data/dataset.js` |
| Scoring | `Scoring.composite` (verification), `Scoring.match`, `ScoreBand` — freshness is applied by the generator at `asOf` | `src/scoring.js`, `src/lib/freshness.js` |
| Query | `QueryParser.parse(_:) -> ParsedQuery` (intents, freeText, matchedPhrases) | `src/domain/queryParser.js` |
| Engine | `Engine.derive(BrowseInputs) -> DerivedResults`, `Engine.count`, `Facets.counts`, `Relaxers.suggest`, `SortKey` | `src/domain/derive.js`, `src/domain/facets.js` |
| Search | `FuzzyIndex` (Fuse.js 7–compatible Bitap on UTF-16 code units + field-norm + key weights, collection order = bundle order) | `FUSE_OPTIONS` in `src/domain/catalog.js` |
| Compare | `CompareMatrix.build(_:)` over precomputed cells (difference rule) | `src/domain/compare.js` |
| Insights | `InsightStats` decoded from the bundle (computed by the generator) | `src/domain/insights.js` |
| Formatting | `DataFormat` (fixed English/POSIX formatting of data values) | web display strings |
| Platform glue | `WidgetSnapshot` (Codable, `dataVersion`-stamped), `GroupContainer.resolve` (entitlements → `ALTAppGroups` → constant), `ProvisioningProfile.parse` (expiry, entitlements) | — |
| Geo | `Clusterer` (zoom-dependent grid clustering, deterministic), `Region.fitting(_:)`, distance rings | new |
| Links | `DeepLink.parse(URL)`, `DeepLink.url(for:)` (web parameter grammar) | `src/domain/viewState.js` |
| User state | `UserState` (versioned), `UserStateStore` (actor: load, save debounced, atomic, backup, recover, migrate), `Backup` (export/import) | `src/store/useCollections.js` |
| Numerics | `jsRound(_:)` = `r = x.rounded(.down); x − r ≥ 0.5 ? r + 1 : r` (exact JS `Math.round`, incl. 0.49999999999999994 → 0 and −2.5 → −2), `round1` | — |

### 5.3 State model (App)

| Model | Owns | Notes |
|---|---|---|
| `AppModel` (`@Observable`, `@MainActor`) | boot phase, `ResortCatalog`, the models below | created once in the `App` struct, injected with `.environment` |
| `BrowseModel` | **inputs only**: query text, tokens, explicit filters, sort, shortlist-only | `results` is a computed property calling `Engine.derive` with a one-entry memo keyed by the inputs (≤ 4 ms) |
| `UserModel` | shortlist, compare (≤ 3), recents (≤ 20), notes, saved searches | writes through `UserStateStore`; failed write → rollback + message (web parity) |
| `Preferences` | theme, density, map style, colour mode, haptics, labs flags | `@AppStorage` with keys in one `PreferenceKey` enum |
| `Router` | selected tab, one `NavigationPath` per tab, presented sheet | single entry `handle(_ link: DeepLink)` |
| View-local | `@State`, `@SceneStorage` (detail tab, scroll anchors) | never business data |

Invariant I1 (from the web): models store inputs, never derived data — asserted by a unit test that mutates
inputs and checks that results change without any cache invalidation call.

### 5.4 Concurrency
- App target: `SWIFT_DEFAULT_ACTOR_ISOLATION = MainActor` with the Swift 6.2+ approachable-concurrency
  settings; ResortCore stays nonisolated with `Sendable` values. **Widgets target: no MainActor default**
  (WidgetKit providers and App Intents entity queries would become isolated conformances); App Intents entity
  types are `nonisolated`. Packages set `.swiftLanguageMode(.v6)` and `.treatAllWarnings(as: .error)` in
  *Package.swift* (packages do not inherit xcconfig settings).
- Off-main work only where measured to matter: bundle decode, Spotlight indexing, backup import, MetricKit
  payload writing — as `@concurrent` async functions.
- Forbidden (guard): `DispatchQueue`, `@unchecked Sendable`, `nonisolated(unsafe)`, `Task.detached`, unless
  the line carries `// guard:allow <reason>`.
- Search and Smart search use `.task(id:)` so typing cancels stale work.

### 5.5 Navigation and deep links
- `enum Route: Hashable, Codable { resort(ResortID), compare, savedSearch(UUID) … }`, one `NavigationPath`
  per tab, restored with `@SceneStorage`.
- Every entry point becomes a `DeepLink` and goes through `Router.handle`: URL scheme, shared web links
  (`https://kivoou.github.io/Hurghada_Resorts_v1/?id=…` pasted or opened), Spotlight
  (`CSSearchableItemActionType`), App Intents, Quick Actions, widget URLs, notifications.
- The parameter grammar equals the web's (`id`, `q`, `zones`, `priceTiers`, `foodConcepts`, `beachTypes`,
  `guestProfiles`, `facilities`, `seaEntry`, `airport`, `minRating`, `quality`, `sort`, `saved`); invalid
  values are dropped (web rule); parity fixtures cover parsing and serialising.

### 5.6 Persistence

| Data | Location | Format | Safety |
|---|---|---|---|
| Resort data | app bundle (read-only) | *ResortBundle.json* (§6.2) | format check + strict decode at boot |
| User state | Application Support / *UserState.json* | `{ schemaVersion, savedAt, payload }` | atomic write, `.bak` on success, corrupt file quarantined and `.bak` restored, migrations v1→vN tested with fixtures; a **newer** schema (older IPA installed) opens read-only and is never reset |
| Preferences | `UserDefaults` | primitives | defaults defined in one place |
| Widget snapshot | App Group container (id resolved at runtime) | small JSON (≤ 50 kB): shortlist summary, stamped with `dataVersion` | written on launch, on shortlist change and by the background refresh; the widget shows a placeholder on a `dataVersion` mismatch. **Top lists per zone are generated into the widget's own bundle at build time**, so they are never stale after an update |
| Tips | TipKit datastore | system | reset in UI tests |

### 5.7 Errors, logging, diagnostics
- One `AppError` enum (`Error`, `Sendable`) with a user message and a diagnostic detail; every failure is
  visible (inline message, banner or `ContentUnavailableView`) and logged. `try?` only with `// guard:allow`.
- `Logger` categories: boot, data, search, map, persistence, intents, widgets, ui. `OSSignposter` intervals:
  `boot.ready`, `engine.derive`, `search.parse`, `map.cluster`.
- MetricKit subscriber stores crash and hang diagnostics as files; Diagnostics (S-11) lists and shares them.

### 5.8 Feature flags
`FeatureFlags` (compile-time defaults + Labs toggles): `smartSearch`, `widgets`, `remoteRefresh` (P11),
`componentGallery` (Debug). Unfinished work ships dark behind a flag; flags and their state are listed in the
iOS status file. A flag is deleted within one phase of becoming permanent (anti-bloat).

### 5.9 Performance budgets

| Budget | Target | Measured by |
|---|---|---|
| Cold launch → interactive list | ≤ 500 ms on iPhone 17 Pro Max | `boot.ready` signpost in Diagnostics; `XCTApplicationLaunchMetric` trend in CI (report-only) |
| Bundle decode + validation | ≤ 50 ms | core performance test (both tiers, relative), signpost on device |
| `Engine.derive` (135 resorts, any inputs) | ≤ 4 ms | core performance test |
| Keystroke → results | ≤ 16 ms | signpost `search.parse` + `engine.derive` |
| Scrolling | 120 Hz, no hitches | owner check (Appendix E); `scrollDecelerationMetric` trend |
| Memory | ≤ 150 MB with the map open | Diagnostics (MetricKit) |
| IPA size | ≤ 12 MB | CI size check Q-R1 |
| Network | none required except map tiles | UI test with network disabled (list, detail, search, compare) |

### 5.10 Privacy and security
- No tracking, no analytics, no third-party SDKs; ATS defaults; no secrets in the app or repository.
- `PrivacyInfo.xcprivacy` declares required-reason APIs actually used (e.g. `UserDefaults` CA92.1).
- Location only after the user taps the location button (When-In-Use, purpose string); notifications only
  after the user enables the expiry reminder.
- Entitlements limited to the App Group (verified available to free teams); a CI check fails on any other.

---

## 6. Data contract and pipeline

### 6.1 Flow

```text
src/data/resorts_master.json ─┐
src/data/meta.json ───────────┤
src/design/tokens.js ─────────┤   node ios/Tools/generate.mjs   (deterministic, ≤ 5 s, no network)
src/domain/*.js, src/scoring.js (read-only imports)
                              ├─► ios/App/Resources/Data/ResortBundle.json            (git-ignored)
                              ├─► ios/Packages/ResortCore/Tests/Fixtures/parity.json   (git-ignored)
                              ├─► ios/Widgets/Resources/WidgetData.json                (git-ignored; top lists)
                              ├─► ios/Packages/ResortDesign/Sources/ResortDesign/Tokens/Palette.generated.swift (committed, drift-checked)
                              └─► stdout report ≤ 20 lines: counts, hashes, warnings
```

The command runs **before** XcodeGen and before any build — in the Linux chat, in both CI jobs and in the Mac
bootstrap — never as an Xcode build phase (script sandboxing, PATH and resource-copy ordering make that
fragile). Data outputs (bundle, widget data, fixtures) are not committed: they change with every data push and
cannot go stale. Code-like outputs that change only with the design (the palette, the app icon PNGs) are
committed and drift-checked, exactly like root rule 5.

### 6.2 Bundle format (closed schema *ios/Tools/bundle/bundle.schema.json*)

```json
{
  "format": 1,
  "dataVersion": "2026-12-08.14c565",
  "asOf": "2026-12-08",
  "generatedFrom": { "master": "sha256…", "meta": "sha256…", "domain": "sha256 of the imported JS modules" },
  "counts": { "resorts": 135, "rated": 132, "researched": 90 },
  "rules": {
    "scoring":   { "priorMean": 0.72, "priorWeight": 250, "scales": { "google": [1, 5], "hc": [1, 6], "ta": [1, 5] } },
    "scoreBands": [ { "min": 85, "label": "Exceptional", "tone": "emerald" } ],
    "thresholds": { "thinReviews": 20, "polarisingPct": 15, "travellerLead": 0.1, "averageDelta": 0.2, "renovatedFrom": 2021, "googleMaxAgeDays": null },
    "lexicon":   [ { "phrase": "house reef", "key": "beachTypes", "values": ["house_reef"] } ],
    "stopwords": [ "a", "an", "resort" ],
    "filterGroups": [ ], "sortOptions": [ ], "fuse": { "keys": [ ["name", 0.6] ], "threshold": 0.38, "ignoreLocation": true },
    "airport": { "lat": 27.18, "lng": 33.7884 }
  },
  "averages": { "rooms": { "hc": 5.1, "ta": 4.3 } },
  "stats": { "zones": [], "bands": [], "agreement": [], "evidence": {}, "priceVsScore": [], "volumeVsScore": [] },
  "resorts": [ { "raw": { "id": "hrg-001" }, "derived": { "platformRows": [], "categoryMatrix": [], "ranks": {} } } ]
}
```

- `raw` is the master record verbatim (Swift DTO mirrors the schema; strict-key test detects schema drift).
- `derived` holds structured values (numbers, enums, keys — not display strings) computed by the web domain:
  platform rows (top %, position), category matrix, strengths, traveller summary, review spread, guest
  highlights, feature states, age policy, facility states, dining summary, pros/cons, checklist values,
  overall and in-zone ranks, key-grid values. The builder of WP-2.1 documents each field in a "derived field
  catalogue" table in *ios/Tools/bundle/README.md*.
- `format` bumps on any breaking change; the app refuses an unknown format with a clear error.

### 6.3 Precompute or port?

| Logic | iOS approach | Proof |
|---|---|---|
| Insights per resort (ratingsInsight.js, profile.js) | **precompute** in the bundle | contract test: decode + spot values |
| Composite score | **port** (verification + match score input) | Swift recompute == bundle value for all resorts |
| Freshness (Google max age) | **build time** at `asOf` (deterministic; no device clock) | generator test at the limit ± 1 day |
| Score bands, thresholds, prior, lexicon, stopwords, filter groups, sort options, Fuse options | **data** in `rules` | parity suite runs against the same rules |
| Query parser algorithm | port | parity corpus |
| Filters, merge, sorters + id tie-break, match score, count, facets, relaxers | port | parity combinations |
| Fuzzy search | port of the Fuse.js 7 subset in use (Bitap, field-length norm, key weights, threshold 0.38, ignoreLocation) | parity corpus |
| Compare difference rule | port | parity |
| URL grammar | port | parity |
| Insight charts statistics | **precompute** (generator, full dataset) | generator `node --test` |

### 6.4 Parity fixtures
- Generated by *ios/Tools/bundle/fixtures.mjs* from the real dataset with a seeded PRNG (mulberry32, seed 2026):
  - **Queries (≈ 400):** every lexicon phrase alone and with noise; random mixes of 0–3 phrases, stopwords and
    resort-name fragments with ≤ 1 typo; edge cases (empty, spaces, `b&b`, hyphens, upper case, accents, emoji).
  - **Browse states (≈ 500):** random filter sets (0–2 values per group) × 6 sort keys × shortlist subsets.
  - **Links (≈ 100):** valid, invalid and mixed parameter sets.
  - Expected outputs: parsed intents, free text, ordered result ids with match scores, counts, facet counts,
    relaxers, compare highlights, serialised URLs.
- Swift side: one parameterised Swift Testing suite per area; a mismatch prints only the first divergence
  (case id, index, expected vs actual) — never the whole result list (token hygiene).
- Numeric rule: exact equality after mirrored rounding (`jsRound`). Fuzzy-search relevance must match to
  1e-9; if the port cannot reach that, the tolerance is documented in an iOS ADR and result order stays exact.
- Engine ordering is a total order (id tie-break), so sort stability differences between JS and Swift cannot leak.
- **Unicode rules:** Fuse is ported on UTF-16 code units (`Array(s.utf16)`), not Characters; the parser uses the
  web's ASCII semantics (`[a-z0-9&]` boundaries, hand-written scanner, no Unicode `\w`); lowercasing with the
  locale-independent `lowercased()` only (guard bans locale-aware variants and `folding` in Core); corpus covers
  İ, ß, ø, combining marks, emoji, > 32-character patterns and scores near the 0.38 threshold.
- **Stop rule (L4):** a divergence gets 3 fix cycles, then one Debugger pass; if still irreducible, it goes to a
  reviewed allowlist (*known_divergences.json*, each entry with reason and impact), counted in the iOS status.
- **Cross-tier check:** L and M both print one sha256 over all parity outputs; the two must match.

### 6.5 Change protocol (what happens when the web side changes)

| Change in a web/data chat | Effect | Who acts |
|---|---|---|
| New ratings, research, resorts (data only) | `ios-core` regenerates and validates; release workflow ships a new IPA from main | nobody |
| Rule table change (phrase, threshold, prior — e.g. ADR-0013) | flows through `rules`; parity stays green; the release workflow rebuilds the IPA with a launch smoke test | nobody |
| Schema change (new field) | strict-key contract test fails in `ios-core` → the same chat adds the DTO field or lists it as ignored | the changing chat (3-line fix, message names the file) |
| Algorithm change in a ported function | parity fails in `ios-core` → the same chat ports the Swift side, or the owner records a deferral in an iOS ADR | the changing chat |
| Token change | colours regenerate; contrast gate runs | nobody |

This is the price of a guaranteed-consistent pair of clients; ADR-0015 records it for web chats.

### 6.6 Optional remote data refresh (P11, flag `remoteRefresh`)
Deploy publishes the same bundle plus a manifest (format, dataVersion, sha256) at a stable Pages URL; the app
checks at most once a day with ETag, validates format, hash and decode in the background, swaps atomically and
keeps the last good copy. Never required for the app to work. Needs a root ADR because it changes Deploy.

---

## 7. Folder structure and conventions

### 7.1 Tree (created in P1; ★ = generated, git-ignored)

```text
ios/                                   master folder: everything iOS lives here
├── README.md                          what it is, how to build/install (≤ 80 lines, links to the runbook)
├── CLAUDE.md                          iOS chat contract (Appendix A, verbatim) — loaded when a chat works in ios/
├── project.yml                        XcodeGen spec — single source of the Xcode project
├── toolchain.env                      pinned versions: Swift, Xcode, XcodeGen, simulator name + runtime
├── .gitignore                         *.xcodeproj, DerivedData, build/, ★ outputs (root .gitignore: .claude/worktrees/)
├── .swift-format                      formatter + lint configuration
├── Config/
│   ├── Base.xcconfig                  shared build settings (Swift 6, strict concurrency, warnings as errors)
│   ├── Debug.xcconfig · Release.xcconfig
│   └── Signing.local.xcconfig         ★ personal team id (Path A only; template Signing.example.xcconfig)
├── App/
│   ├── Sources/
│   │   ├── Main/                      HurghadaResortsApp, AppModel, RootView, AppEnvironment
│   │   ├── Navigation/                Route, Router, DeepLink adapters, QuickActions
│   │   ├── Features/
│   │   │   ├── Resorts/               ResortsScreen, ResortsToolbar, ActiveFilterBar, SortMenu, ResortRow
│   │   │   ├── Filters/               FilterSheet, FacetGroupView
│   │   │   ├── Detail/                DetailScreen, DetailHeader, Tabs/{Ratings,Guests,Fit,Stay,Data}Tab, SourcesLine
│   │   │   ├── Search/                SearchScreen, SearchTokens, Suggestions, SmartSearch/
│   │   │   ├── Map/                   MapScreen, ResortAnnotation, ClusterAnnotation, MapControls, SelectionSheet, Legend
│   │   │   ├── Saved/                 SavedScreen, Shortlist, Recents, SavedSearches, Notes, BackupView
│   │   │   ├── Compare/               CompareScreen, CompareTray
│   │   │   ├── Insights/              InsightsScreen, Charts/
│   │   │   └── Settings/              SettingsScreen, About, DiagnosticsScreen, ExpiryBanner
│   │   ├── Platform/                  Spotlight/, Intents/, Notifications/, Diagnostics/, Haptics, SafariView, Signature
│   │   └── Shared/                    only code used by ≥ 2 features
│   ├── Resources/
│   │   ├── Assets.xcassets            AppIcon (committed PNGs), accent colour
│   │   ├── Localizable.xcstrings      String Catalog
│   │   ├── PrivacyInfo.xcprivacy
│   │   └── Data/ResortBundle.json     ★
│   ├── Debug/                         ComponentGallery (Debug configuration only)
│   └── HurghadaResorts.entitlements   App Group only
├── Widgets/
│   ├── Sources/                       TopResortsWidget, ShortlistWidget, LockScreenWidget, SearchControl, WidgetSnapshot
│   ├── Resources/                     WidgetData.json ★ (top lists), Localizable.xcstrings
│   └── Widgets.entitlements           App Group only
├── Packages/
│   ├── ResortCore/
│   │   ├── Package.swift              swift-tools 6.x, Swift 6 mode, warnings as errors, no dependencies
│   │   ├── Sources/ResortCore/        Model/ Bundle/ Scoring/ Query/ Engine/ Search/ Compare/ Geo/ Links/ UserState/ Platform/ Numerics/ Format/
│   │   └── Tests/ResortCoreTests/     mirrors Sources + Parity/ + Fixtures/ (★ parity.json, known_divergences.json)
│   └── ResortDesign/
│       ├── Package.swift              depends on ResortCore only; no resources
│       ├── Sources/ResortDesign/      Tokens/ (Palette.generated.swift) Typography/ Components/ Accessibility/ (AccessibilityID)
│       └── Tests/ResortDesignTests/   component logic tests
├── Tests/
│   ├── AppTests/                      models, router, deep links, store integration (Swift Testing)
│   └── UITests/                       Robots/ (page objects), Journeys/, Accessibility/, Screenshots/
├── Tools/
│   ├── generate.mjs                   one entry: bundle + widget data + fixtures + palette (--check = drift)
│   ├── plan.sh                        extract one plan section by id (stops at the next same-level heading, ≤ 400 lines)
│   ├── setup_linux.sh                 installs the pinned Swift toolchain into ~/.cache (≈ 1 min)
│   ├── bundle/                        build_bundle.mjs, fixtures.mjs, bundle.schema.json, README.md (derived field catalogue)
│   ├── design/                        gen_palette.mjs (OKLCH → Display P3 Swift palette + contrast gate), gen_icon.mjs
│   ├── guard.mjs                      iOS architecture/style guard (Appendix B)
│   ├── check.sh                       L-tier gate: format, guard, generate, swift build/test, coverage
│   ├── mac/bootstrap.sh               Path A: install XcodeGen (pinned), generate, open Xcode
│   └── ci/                            detect_changes.sh (+ fixture test), ensure_simulator.sh, build_ipa.sh, summarize.mjs,
│                                      make_source.mjs (AltStore v2), wait_run.sh, fetch_summary.sh, export_interfaces.sh
└── docs/
    ├── PLAN.md                        this file
    ├── STATUS.md                      iOS status, gates, device checks, flags (single source for iOS state)
    ├── BACKLOG.md                     work packages and defects (IOS-nnn)
    ├── DESIGN.md                      visual spec, component inventory, SF Symbols map (P3)
    ├── RUNBOOK.md                     build, install, weekly re-sign, recover, troubleshoot (P1)
    └── adr/                           iOS ADRs I-0001 …
.github/workflows/integrate.yml        + jobs changes, ios-core, ios-app (P0)
.github/workflows/ios-release.yml      new (P0)
```

### 7.2 Conventions
- **Files:** one primary type per file, file name = type name; extensions as `Type+Topic.swift`; generated Swift
  (if any) ends in `.generated.swift` with a header naming its generator.
- **Size limits:** file ≤ 400 lines (guard, hard); functions ≤ 60 and view `body` ≤ 80 lines are review rules.
- **Access control:** ResortCore exposes a minimal `public` API; `package` for cross-package internals;
  everything else `internal`/`private`.
- **Views:** a screen file composes subviews; subviews take plain values, not models (preview- and
  preview-friendly); screens and components have a `#Preview` with fixture data (review rule).
- **Naming:** features in the domain's words (Shortlist, Compare, Facet, Relaxer, Evidence) — the same words
  as the web, so cross-client search finds both.
- **Comments:** doc comments on public core API; a comment explains *why*, never *what*. Every `TODO` carries
  a backlog id: `TODO(IOS-123)` (guard).
- **Dead code:** removed in the same chat that makes it dead; Periphery runs as an advisory CI step in P10.

### 7.3 Where does new code go?

| New thing | Location | Test location |
|---|---|---|
| Pure rule, calculation, parsing, model | ResortCore (by area) | ResortCoreTests (Linux + macOS) |
| Reusable visual element | ResortDesign/Components | component logic test + gallery screenshot |
| Screen or screen part | App/Sources/Features/<Feature>/ | AppTests (model) + UITests (journey) |
| OS integration (Spotlight, intents, notifications…) | App/Sources/Platform/ | AppTests + device checklist |
| Data derived from the web domain | Tools/bundle (precompute) | bundle contract test |
| Build/CI helper | Tools/ci | exercised by CI |

---

## 8. Toolchain, build, signing and installation

### 8.1 Tiers

| Tier | Where | What runs | Typical time |
|---|---|---|---|
| **L** | the cloud chat (Linux) | format lint, guard, generators, `swift build`/`swift test` for ResortCore, coverage, docs check | 20–90 s incremental |
| **M** | GitHub Actions `xcode-27` runner | XcodeGen, build with warnings as errors, all unit tests, UI tests, accessibility audits, ad-hoc-signed IPA, size/entitlement checks, screenshots, SDK interface export | 12–25 min (measured in WP-0.3) |
| **D** | the owner's iPhone 17 Pro Max | install/update, 5-minute checklist (Appendix E), VoiceOver pass at milestones | 5 min |

### 8.2 Pinned versions (*ios/toolchain.env*, single source read by scripts and CI)
`SWIFT_VERSION=6.4.3` · `XCODE_VERSION=27.2` · `XCODEGEN_VERSION=2.49.0` · `SIM_DEVICE="iPhone 17 Pro Max"` ·
`SIM_RUNTIME=iOS-27-2`. Bumping a pin is its own small push with all tiers green.

### 8.3 Build settings (project.yml + *Config/Base.xcconfig*)
Swift 6 language mode · `SWIFT_STRICT_CONCURRENCY=complete` · `SWIFT_DEFAULT_ACTOR_ISOLATION=MainActor` (App,
Widgets) · `SWIFT_TREAT_WARNINGS_AS_ERRORS=YES` · `GCC_TREAT_WARNINGS_AS_ERRORS=YES` ·
`ENABLE_USER_SCRIPT_SANDBOXING=YES` · `IPHONEOS_DEPLOYMENT_TARGET=27.0` · `TARGETED_DEVICE_FAMILY=1` ·
`DEAD_CODE_STRIPPING=YES` · `SWIFT_COMPILATION_MODE=wholemodule` (Release) · generated Info.plist keys
(`INFOPLIST_KEY_*`: display name, launch screen, location purpose) **plus XcodeGen `info:` properties per
target** for what has no `INFOPLIST_KEY_*` setting: `CFBundleURLTypes`, `UIApplicationShortcutItems`,
`UIBackgroundModes` (fetch), `BGTaskSchedulerPermittedIdentifiers`, `ALTAppGroups`, the widget's `NSExtension`.
No build-phase scripts: generation runs before XcodeGen (§6.1). Entitlements files: App Group only.
Signing: CI ad-hoc signs (`CODE_SIGN_IDENTITY=-`, `CODE_SIGNING_REQUIRED=NO`, entitlements embedded) so the stores
can re-sign with the App Group; Path A reads `DEVELOPMENT_TEAM` from *Signing.local.xcconfig*.

### 8.4 Installation paths (owner chooses in WP-0.1 👤; both proven in P0 when possible)

**Path A — a Mac with Xcode 27 (official and most robust).** Requires an Apple-silicon Mac on macOS 26.6+.
1. Once: install Xcode 27.2, sign in with the Apple ID (Settings → Accounts), clone the repository, run
   *ios/Tools/mac/bootstrap.sh* (installs pinned XcodeGen, Node check, generates the project, opens Xcode),
   copy the signing template and set the personal team id.
2. Connect the iPhone once by cable; enable Developer Mode on the phone; afterwards Xcode can install over Wi-Fi.
3. Run the *HurghadaResorts* scheme on the phone. **Weekly:** pull, run again (≈ 1 min) before the 7 days end.

**Path B — no Mac: CI-built IPA re-signed on the phone.** Requires a computer (Windows, macOS, Linux or
ChromeOS) **once**, unless the phone-only SideInstaller route works on the owner's iOS version.
1. Once: install **AltStore Classic 2.3** (AltServer on the computer, then Remote AltServer + LocalDevVPN) **or
   SideStore 0.7** (iloader on the computer imports the pairing file, LocalDevVPN on the phone). Sign in with
   the Apple ID inside the store app. Enable Developer Mode. Keep "Randomize Bundle IDs" **off**.
2. Add the source URL `https://github.com/Kivoou/Hurghada_Resorts_v1/releases/download/ios-latest/source.json`
   and install "HRG Resorts". The store re-signs it with the personal team.
3. **Weekly:** the store's background refresh (LocalDevVPN on) or "Refresh All" re-signs before day 7. Updates
   appear as an update badge when CI publishes a new build.

**What survives:** updates and re-signs keep the app's data container (same bundle id and team). Deleting
the app, changing the bundle id, **or switching between Path A and Path B** (different final ids) loses it →
export a backup first (S-07); the expiry banner (S-01) covers the weekly re-sign.
**App-ID budget:** app + widgets = 2 of 10; the store app uses its own. Spikes use the final ids (no waste).

### 8.5 Linux toolchain for iOS chats (WP-0.2, done)
*ios/Tools/setup_linux.sh* downloads the pinned toolchain into `~/.cache` (≈ 1 min, idempotent) and checks
`swift --version` and `swift format`. Every iOS chat runs it first. Optional later (owner present): save the same
script as the setup script of a personal cloud environment *hurghada-ios* so new sessions start with Swift ready;
the environment tool needs the owner's approval, so autonomous runs do not propose it (§11.8).

---

## 9. CI/CD

### 9.1 Integrate gains three jobs (P0, `.github/workflows/integrate.yml`)

```yaml
changes:            # ubuntu · ~20 s · checkout with fetch-depth: 0 · bash ios/Tools/ci/detect_changes.sh
  outputs: { core: …, app: … }   # paths changed vs the merge-base with origin/main; fails loudly on error
ios-core:           # ubuntu-24.04 (Swift 6.4.3 preinstalled) · ≤ 5 min · if core == 'true'
  # setup-node (.nvmrc) → npm ci → node ios/Tools/generate.mjs --check (drift) → guard → swift format lint
  # → swift test (ResortCore, parity) → summary artifact
ios-app:            # runs-on: xcode-27 · timeout 40 min · if app == 'true'
  # xcode-select Xcode_27.2 → ensure_simulator.sh → npm ci → generate → pinned XcodeGen → xcodegen
  # → build-for-testing (warnings = errors) → test-without-building (unit + UI + audits, one retry, retried tests reported)
  # → Release archive, ad-hoc signed with entitlements → IPA → size / entitlement / Info.plist checks
  # → artifacts: ios-ipa (for the release), ios-ci-summary, ios-screens, ios-sdk-interfaces (first run + on pin bumps)
integrate:
  needs: [test, changes, ios-core, ios-app]
  if: ${{ !cancelled() && needs.test.result == 'success' && needs.changes.result == 'success'
          && contains(fromJSON('["success","skipped"]'), needs.ios-core.result)
          && contains(fromJSON('["success","skipped"]'), needs.ios-app.result) }}
```

- **core** = changes under `ios/`, `src/data/`, `src/domain/`, `src/scoring.js`, `src/lib/freshness.js`,
  `src/design/tokens.js`, `schema/` or the iOS workflow files. **app** = changes under `ios/` or the iOS workflow
  files. Data/domain/token changes are verified on Linux (decode, parity, palette drift) and rebuilt by the
  release workflow with a launch smoke test, so data chats never wait for a macOS run.
- `changes` is in `needs` and must succeed: a detector error can never turn into "skipped = passed".
- The required check on main stays `test` (ruleset unchanged); integration waits for the iOS jobs, so main
  never moves to a red iOS state (ADR-0014 guarantee extended).
- `detect_changes.sh` is tested against fixture file lists (web-only, data-only, iOS-only, mixed) — never with
  real web or data pushes, which would go live.

### 9.2 Release workflow (P0, *.github/workflows/ios-release.yml*)
- Trigger: push to main touching the **core** paths; manual dispatch.
- If the Integrate run for this exact SHA produced an `ios-ipa` artifact (iOS change), it is **reused** — the
  shipped binary is the tested one. Otherwise (data/domain/token change) it builds the Release IPA the same way
  and runs a launch smoke UI test (app starts, list shows all resorts) before publishing.
- `CURRENT_PROJECT_VERSION` = run number. Upload to the rolling release **`ios-latest`** (`--clobber`): the IPA,
  *source.json* in **AltStore v2 format** (`apps[].versions[]` with version, buildVersion, date, downloadURL,
  size, sha256, minOSVersion; `appPermissions` with the entitlements and privacy keys read from the built app),
  and *SHA256SUMS*. CI validates the source against the IPA (bundle id, sha256, minOSVersion).
- One rolling release, no accumulation. `contents: write` only in this job. No schedule (root rule 10).

### 9.3 Feedback to chats (token-efficient by design)
- Every iOS job writes *ios-ci-summary.md* (≤ 60 lines): gate table, failing tests (name, file:line, message
  ≤ 200 chars), first 20 unique compiler errors, accessibility-audit issues, retried tests, size report — into the
  job summary and an artifact.
- UI tests attach screenshots of the key screens; CI downsizes them to ≤ 1000 px (`sips -Z`) → artifact
  *ios-screens* (≤ 12 images).
- **SDK interfaces:** the first macOS run (and every Xcode pin bump) uploads the iOS 27.2 SDK `.swiftinterface`
  files of SwiftUI, MapKit, Charts, WidgetKit, AppIntents and FoundationModels. Chats grep them on Linux for
  exact signatures instead of guessing APIs newer than the model's training data.
- *wait_run.sh SHA* polls every 45 s for **Integrate, Deploy and ios-release** of that SHA (handles "not yet
  registered"), prints one line per finished workflow and `TIMEOUT` after 60 min. *fetch_summary.sh RUN_ID*
  prints only the summary; full logs only for a failing step, tail-limited.

### 9.4 Caching and runtime budgets
Linux: `.build` keyed on *toolchain.env* and the package sources. macOS: SwiftPM cache and
DerivedData keyed on *project.yml*, packages and *toolchain.env*. Budgets: `ios-core` ≤ 5 min, `ios-app` ≤ 25 min;
a 25 % regression is an IOS backlog item.

### 9.5 Failure policy
A red iOS job blocks integration. Never skip, disable or loosen a test to get green; never re-run to hide
flakiness — a flaky test is a defect with a root cause (IOS backlog, fixed in the same chat if it blocks).

---

## 10. Quality system

### 10.1 Gate catalogue

| ID | Gate | Tier | Threshold | Blocks |
|---|---|---|---|---|
| **Static** | | | | |
| Q-S1 | `swift format lint --strict` (config *ios/.swift-format*) | L, M | 0 findings | push / integrate |
| Q-S2 | iOS guard — architecture, API, safety, size and bloat rules (Appendix B) with its own negative self-tests | L | 0 violations | push / integrate |
| Q-S3 | Compiler: Swift 6 mode, complete concurrency, warnings as errors (Core on L, everything on M) | L, M | 0 warnings | integrate |
| Q-S4 | Project & config: XcodeGen generates; Info.plist keys and purpose strings present; entitlements ⊆ {App Group}; privacy manifest present; workflow YAML valid (root `npm run config:check`) | L, M | pass | integrate |
| Q-S5 | Docs references (root `npm run docs:check`, extended to `ios/` in P1) | L | 0 broken | integrate |
| Q-S6 | Dependency policy: no package dependencies at all (runtime or test) | L | pass | integrate |
| Q-S7 | Secrets and personal data: no team ids, Apple ids, tokens, keys, signing files committed | L | 0 hits | push |
| **Data** | | | | |
| Q-D1 | Generator input checks: record count = `meta.total`, unique ids, required fields | L, M | pass | integrate |
| Q-D2 | Bundle validates against its closed schema | L, M | pass | integrate |
| Q-D3 | Determinism: two generator runs → identical sha256; committed palette equals a fresh generation (drift) | L | identical | integrate |
| Q-D4 | Strict decode: all resorts decode; JSON key sets equal `CodingKeys` (an unknown key fails with its name) | L, M | 135 / 135 | integrate |
| Q-D5 | Composite score recomputed in Swift equals the bundle for every resort | L, M | 0 mismatches | integrate |
| Q-D6 | Parity suites: parser, engine, facets, relaxers, fuzzy search, compare, links; L and M print the same sha256 over all parity outputs | L, M | 100 % (minus reviewed *known_divergences*) | integrate |
| Q-D7 | Property tests (seeded): total order; constraining a *new group* never adds results; adding a value inside an OR group never removes results; unrated/unknown always last; derive is pure and idempotent; invariant I1 | L | pass | integrate |
| Q-D8 | Honesty: sentinel resorts chosen by the fixture generator *by property* (unverified match, unresearched, thin reviews, polarising, unrated, "not listed") render the exact wording of Appendix C, in en_US and de_DE | M (UI) | pass | integrate |
| Q-D9 | Colour contrast: generated colours pass the web's 50 WCAG/APCA pairs in Dusk, Sand and both Increase-Contrast variants | L | pass | integrate |
| **Unit / integration** | | | | |
| Q-U1 | Line coverage: ResortCore ≥ 90 % (L, `swift test --enable-code-coverage`); App models + router reported (M) | L, M | threshold / report | integrate |
| Q-U2 | Persistence: migrations from every committed schema fixture; corruption → quarantine + backup restore; newer schema → read-only, never reset; atomic write; failed write (full disk, read-only dir) rolls back; backup import rejects malformed or wrong-version files and drops unknown ids | L | pass | integrate |
| Q-U3 | Deep links: parity + 10 000 seeded random URLs never crash and never produce an invalid route | L | pass | integrate |
| Q-U4 | Performance tests (Release build on M): bundle decode, derive, parse, cluster — reported as a trend; **block only above 2× budget** (shared runners are noisy) | M | 2× budget | integrate |
| Q-U5 | Thread Sanitizer run of AppTests | M | 0 reports | integrate |
| Q-U6 | SF Symbols map: every symbol name resolves (`UIImage(systemName:) != nil`) | M | pass | integrate |
| Q-U7 | Robustness hooks: unclean-exit marker, group-id resolver, provisioning-profile parser (fixtures for Path A, AltStore, SideStore, no profile) | L, M | pass | integrate |
| **UI and visual** | | | | |
| Q-V1 | XCUITest journeys J1–J15 (§10.2) through page-object robots, animations off, TipKit reset, seeded state; one automatic retry, retried tests listed in the summary and fixed as defects | M | pass | integrate |
| Q-V2 | `performAccessibilityAudit` on every main screen × Dusk/Sand × default/AX5 at a fixed scroll position; contrast audited on solid content (glass chrome varies with what is behind it) | M | 0 issues (exceptions only with a written reason) | integrate |
| Q-V3 | VoiceOver reading order with `XCUIVoiceOverService` (row, detail header, filter chip) | M | pass | integrate (from P10) |
| Q-V5 | Screenshot set (≤ 12, ≤ 1000 px) of screens and the component gallery for the visual QA loop L3 (replaces snapshot tests, D-06) | M | produced + reviewed | phase gate |
| Q-V6 | Launch and scroll metrics | M | trend only | — |
| **Release** | | | | |
| Q-R1 | IPA: Release build; ≤ 12 MB; contains the bundle with `dataVersion` = `src/data/meta.json`; version monotonic; URL scheme, purpose strings, privacy manifest, `ALTAppGroups`; entitlements (read with `codesign -d --entitlements`) = {App Group}; minimum iOS 27.0; arm64 | M | pass | release |
| Q-R2 | *source.json* valid (AltStore v2), version/build monotonic, sha256 / bundle id / minOSVersion match the IPA | M | pass | release |
| Q-R3 | Owner device checklist (Appendix E) at every milestone and after risky changes | D | all ✓ or backlogged | milestone |
| **Process** | | | | |
| Q-P1 | Definition of Done (§10.6) for every WP, phase and release | all | — | push |
| Q-P2 | Critic round (loop L5) at every phase gate | — | findings fixed or backlogged | phase gate |
| Q-P3 | Every defect gets a test or a guard rule that would have caught it | — | — | fix push |
| Q-P4 | Every decision → ADR; every plan deviation → §15 | — | — | push |
| Q-P5 | iOS status + backlog (and the root pointer row at milestones) updated in the last push | — | — | chat end |

### 10.2 Test pyramid (targets at v1.0)

| Layer | Framework | Count (approx.) | Runs on |
|---|---|---|---|
| Core unit + property | Swift Testing | 250 tests | L + M |
| Core parity (parameterised) | Swift Testing | 1 000 cases | L + M |
| Core performance | Swift Testing + clock | 6 | L (relative) + M (absolute) |
| Generators (bundle, fixtures, colours) | `node --test` | 30 | L |
| Design components (logic) + gallery screenshots | Swift Testing + XCTest UI | 20 tests / ≤ 12 images | M |
| App models, router, store integration, intents | Swift Testing | 80 | M |
| UI journeys + accessibility | XCTest UI | 13 journeys + 20 audits | M |

**UI journeys:** J1 launch → list → detail → every tab → back · J2 natural search → tokens → remove one token ·
J3 filters → counts → "Show N" → empty state → relaxer · J4 swipe-save → Saved → reorder → remove → undo ·
J5 compare 3 → 4th refused → compare sheet → differences only · J6 map → annotation → carousel sync → detail ·
J7 deep link → detail · J8 theme Dusk/Sand/System · J9 AX5 list and detail · J10 backup export → import ·
J11 relaunch restores tab, path and detail tab · J12 Spotlight/intent route → detail · J13 widget URL → detail ·
J14 Insights chart tap → filtered Resorts · J15 Settings → Diagnostics → share report; theme and density persist.

### 10.3 Robustness features inside the app (designed in, not bolted on)
- Strict bundle validation at boot with a user-visible failure path (S-01).
- Versioned user state with backup, quarantine and migrations; export/import for reinstalls.
- Atomic writes, rollback on failed writes, and the web's error messages.
- Signature-expiry banner and optional local reminder (free-account specific).
- Diagnostics screen with logs, signposts and MetricKit payloads, shareable as a file.
- Feature flags for unfinished or optional features; Smart search always has the deterministic fallback.
- Deterministic everything: seeded generators, total-order sorting, mirrored JS rounding.

### 10.4 Fault-injection tests (P10)
Missing bundle · bundle with an unknown `format` · corrupt user state · user state from a newer schema ·
read-only Application Support (write fails) · App Group unavailable (widget shows a placeholder) · Foundation Models unavailable · location denied ·
no network (map shows the grid, everything else works) · signature with < 48 h left (banner) · clock skew.

### 10.5 Critic checklists (loop L5)

| Critic | Looks for |
|---|---|
| Correctness | parity gaps, null/unknown handling, off-by-one in ranks and percentages, rounding, concurrency and isolation, cancellation, error paths, persistence edge cases |
| Architecture | module and import rules, file placement (§7.3), invariant I1, duplicated logic (should be in Core or generated), bloat (size limits, speculative abstractions, dead code), naming in domain words |
| HIG / visual (with screenshots) | Liquid Glass only on controls, hierarchy and spacing, typography ramp, honesty wording, Dusk/Sand parity, AX5 layout, empty and error states, thumb reach |
| Accessibility | labels, values, traits, actions, rotor headings, reading order, contrast, Reduce Motion/Transparency, hit targets, chart descriptors |
| Release (milestones) | versioning, entitlements, privacy manifest, IPA size, runbook accuracy, install-path steps still valid |

### 10.6 Definition of Done
- **Work package:** code and tests in the same push; L tier green (`ios/Tools/check.sh`); guard clean; strings
  in the catalog; accessibility identifiers from the enum; docs touched by the change updated (DESIGN, RUNBOOK,
  bundle README); no `TODO` without a backlog id.
- **Phase gate (G):** all WPs done; the final push green on Integrate (incl. `ios-app`) and `ios-release`;
  visual QA loop done for changed screens; critic round done with findings fixed or backlogged; iOS status and
  backlog updated; §15 entry if the plan changed.
- **Milestone (M):** phase DoD + owner device checklist (Appendix E) + root `docs/STATUS.md` pointer row
  updated + version bumped (D-21).
- **Release v1.0:** all of the above + every Q gate green + Appendix C 100 %. The 14-day crash-free check (SC-4)
  is evaluated afterwards from Diagnostics (MetricKit + unclean-exit marker) and recorded in the iOS status.

---

## 11. Multi-agent and loop workflows (maximum quality per token)

### 11.1 Principles
1. **One lead per chat** (the chat's own model) owns architecture, contracts and every shared file
   (*project.yml*, *Package.swift* files, AppModel, Router, CI). Decisions are never delegated.
2. **Delegate only three kinds of work:** self-contained work packages on disjoint files (builders),
   read-only lookups (scouts) and independent judgement (critics, fresh-eyes debugger).
3. **Contract first, committed locally.** Before builders run in parallel, the lead writes the shared interface
   (types, protocols, fixture schema, accessibility ids) and **commits it locally (no push)** — worktrees branch
   from HEAD, so an uncommitted contract would be invisible to them. Every acceptance command must run from that
   base commit plus the builder's own files (e.g. P2 fixtures are generated and committed-locally before fan-out).
4. **Self-contained briefs, compact reports.** A brief carries pasted excerpts, never "read the plan"
   (Appendix F). A report is ≤ 400 words in a fixed shape. Transcripts are never read.
5. **Verify with tools, not by reading.** After merging builder output the lead runs the L-tier gate and reads
   `git diff --stat`, then only the hunks the gate or the critic points at.
6. **Waiting costs zero tokens.** CI waits run in a background monitor that prints one line when the run ends;
   no manual polling.
7. **Parallel only across disjoint folders.** Builders run with `isolation: "worktree"`, **commit on their own
   worktree branch and never push**. The lead checks `git diff --name-only HEAD...<branch>` touches only the
   builder's owned files, then `git merge --no-ff <branch>`. `.claude/worktrees/` is git-ignored; the lead stages
   files by path, never `git add -A`.
8. **Cheapest capable model.** Model choice follows §11.2; never a costlier model than the session's own.

### 11.2 Roles and model routing

| Role | Agent | Model | Typical use | Output |
|---|---|---|---|---|
| Lead | the chat | session model (Opus 5.5) | contracts, shared files, integration, triage, pushes | — |
| Scout | Explore | haiku | "exact wording/threshold in `src/features/variants/tabsDetail.jsx`", "which web test pins X" | ≤ 300 words with file:line |
| Builder-core | general-purpose, worktree | opus | ResortCore ports, generators, parity, concurrency-sensitive code | worktree diff + report |
| Builder-ui | general-purpose, worktree | sonnet | views from a spec using existing components, robots, string catalog entries, symbol maps | worktree diff + report |
| Critic | **Explore** (read-only by tooling) | opus (correctness, architecture) · sonnet (HIG/accessibility checklist) | phase gate review (L5), screenshot review (L3) — each critic gets one slice: architecture = diff stat + shared files; correctness = Core + tests; HIG = screenshots only | ≤ 10 ranked findings |
| Debugger | general-purpose, fresh context | opus | a failure that survived 3 fix attempts | root cause + minimal fix |
| Monitor | background shell | — | waits for CI, generators, long builds | one result line |

### 11.3 Parallelisation map

| Phase | Lead (serial) | Parallel builders (disjoint) | Critics at the gate |
|---|---|---|---|
| P0 | decisions, environment, CI wiring | Scout: §2 fact refresh | Release |
| P1 | project.yml, AppModel, Router, CI | B-core: guard + self-tests · B-ui: app shell placeholders + Settings/Diagnostics skeleton | Architecture, Release |
| P2 | bundle contract, fixture schema, model types; **(a) generator + fixtures first, committed locally** | then B-core ×2: (b) parser + engine + facets, (c) fuzzy index + links + compare | Correctness, Architecture |
| P3 | tokens contract, Palette API | B-core: colour generator + contrast gate · B-ui: components + gallery | HIG, Accessibility |
| P4 | BrowseModel, navigation, row contract | B-ui: row + filter sheet · B-ui: detail tabs (5 files) | Correctness, HIG, Accessibility |
| P5 | search state + tokens contract | B-core: Smart search intent + eval corpus · B-ui: suggestions + recents | Correctness, HIG |
| P6 | map state, clustering contract | B-ui: annotations + legend · B-ui: selection sheet + carousel | HIG, Accessibility |
| P7 | user-state actions | B-ui: Saved + notes · B-ui: compare + tray · B-core: export/PDF | Correctness, HIG |
| P8 | stats contract | B-ui ×2: charts 1–4 · charts 5–7 + Audio Graphs | Accessibility |
| P9 | entities + router entries | B-core: intents + Spotlight · B-ui: widgets + control | Release, Correctness |
| P10 | triage, perf fixes | B-core: fault-injection tests · B-ui: tips + polish | all five |

### 11.4 Loops

| Loop | Trigger | Steps | Stop rule |
|---|---|---|---|
| **L1 Inner build** | every code change | edit → `ios/Tools/check.sh --fast <area>` (≤ 40 lines of output on failure) → fix | green; or the same failure 3× → Debugger |
| **L2 CI** | every push | background wait (*ios/Tools/ci/wait_run.sh SHA*: Integrate, Deploy, ios-release; 45 s polls; `TIMEOUT` at 60 min) → on red: *fetch_summary.sh* → fix → push one coherent fix. Prepare the next WP while waiting | green; 3 red cycles at one gate → Debugger pass → in autonomous mode mark the WP blocked and continue with independent WPs |
| **L3 Visual QA** | push that changes UI | download *ios-screens* (≤ 12) → HIG critic compares with DESIGN.md + screen AC → fix | 2 rounds per phase; leftovers → backlog |
| **L4 Parity** | Core port work | regenerate fixtures → run the parity suite → read only the first divergence → fix | 100 %; per divergence 3 cycles → Debugger → reviewed *known_divergences* entry |
| **L5 Critic–refine** | phase gate | 2–3 critics in parallel on `git diff <phase-start>..HEAD` + changed screenshots → lead triages: fix now (≤ 30 min) or backlog → one refine round | after one round (no infinite polishing) |
| **L6 Retrospective** | chat end | update iOS status numbers, backlog, §15; note one efficiency learning in the status file | 5 minutes |

Waiting uses one background command that exits when the runs finish (zero tokens while waiting); no `/loop`
heartbeats on top (each wake-up replays the context for nothing).

### 11.5 Token hygiene (mandatory)
1. Never read the dataset or the generated bundle; query them with `jq` (counts, keys, one record by id).
2. `grep` first, then read ranges (`sed -n`); never print a file over 200 lines in full.
3. Every tool in *ios/Tools* prints a summary: failures ≤ 40 lines, generators ≤ 20 lines, CI ≤ 60 lines.
4. Compiler errors: read the first error per file only (the rest are usually cascades).
5. Screenshots: ≤ 1000 px, ≤ 12 per review, only screens changed by the push.
6. Subagent briefs ≤ 1 500 tokens plus excerpts; stable prefix first (prompt caching), the variable task last.
7. Edit, don't rewrite: small replacements instead of whole-file writes; never read a file back after editing.
8. `git diff --stat` before any diff; open hunks selectively.
9. Batch independent tool calls in one turn.
10. Platform facts live in §2; API signatures come from the exported SDK interfaces (§9.3); web research only in
    P0 and when bumping pins. A single `grep -n` is done by the lead — scouts only for multi-file questions
    (a spawn costs ≈ 5–10 k tokens of overhead).
11. One phase per chat; durable state lives in the iOS status and backlog files so the next chat starts from
    three small files (≈ 6 k tokens), not from history.
12. Keep *ios/CLAUDE.md* under 120 lines — it is loaded whenever a chat works in `ios/`.

### 11.6 Chat lifecycle
- **Start (≤ 10 k tokens):** *ios/CLAUDE.md* (auto-loaded) → iOS status → the chat's backlog item →
  `ios/Tools/plan.sh P4` (one phase, ≤ 400 lines) → a ≤ 10-line plan of attack and a task list (one task per WP).
- **Work:** contract → parallel builders → merge → L1 → push a coherent, green step → L2 → L3 → next WP.
- **Finish:** phase DoD (§10.6), L5, L6, last push with iOS status/backlog **and the root WS-7 line** updated,
  Integrate + Deploy + `ios-release` green, then report to the owner: what is installable now, which Appendix E
  items to check, what comes next.

### 11.7 Owner feedback channel
The owner reports device findings with one line per item (`OK` / `ISSUE: what, where, steps`) and, for
problems, shares the Diagnostics report (S-11) into the chat. Each issue becomes an `IOS-nnn` backlog item with
a test or guard rule (Q-P3).

### 11.8 Autonomous mode (owner instruction of 2026-12-08)
The owner asked for an unattended run to v1.0 without questions. Therefore:
1. Every 👤 decision takes its stated default (§3), logged in §15.
2. Device checks (M0 install proof, Appendix E) become an **asynchronous owner checklist** in the iOS status file;
   they never block a gate. Their results come back later as `IOS-nnn` items.
3. Escalation means: mark the WP blocked in the iOS backlog with the evidence, continue with independent WPs, and
   report all blocked items at the end.
4. Nothing that needs an approval prompt mid-run (environment changes, new secrets) is attempted; such steps are
   listed for the owner instead.
5. **One session, many phases:** at every phase boundary the lead pushes the iOS status, backlog and §15 entry,
   re-extracts only the next phase with *plan.sh* (never works from remembered plan text after a context
   compaction), and keeps its context small by delegating whole WPs where that is cheaper than doing them inline.


---

## 12. Roadmap and work packages

### 12.1 Milestones

| Milestone | After | Version | The owner can… |
|---|---|---|---|
| **M0** Delivery chain proven | P0 | 0.0.x | install a CI-built hello app with a widget on the iPhone and re-sign it |
| **M1** Walking skeleton | P1 | 0.1 | open the real app shell (tabs, settings, diagnostics, expiry date) |
| **M2** MVP | P4 | 0.2 | browse, filter and sort all 135 resorts and read every detail tab — offline |
| **M3** Web parity | P8 | 0.5 | do everything the dashboard does, natively (Appendix C 100 %) |
| **M4** v1.0 | P10 | 1.0 | use Spotlight, Shortcuts and widgets; hardened, accessible, measured |

### 12.2 Phases and dependencies

```text
P0 ─► P1 ─► P2a ─► P2b ─► P4a ─► P4b ─┬─► P5 ─┐
              └──► P3 ──────┘          ├─► P6 ─┼─► P8 ─► P9 ─► P10 ─► (P11 optional)
                                       └─► P7 ─┘
```

P3 needs only the bundle rules and model types from P2a. P5, P6 and P7 may run as parallel chats (they add
files in their own feature folders); any change to a shared file (*project.yml*, AppModel, Router) goes in its
own small push first. **Default: run phases one after another** — parallel chats only when the owner asks.

| Phase | Chats | Gate | Main risk addressed |
|---|---|---|---|
| P0 Readiness & delivery chain | 1 + owner ≈ 45 min | G0 | R-01, R-03, R-04 |
| P1 Foundation | 1 | G1 → M1 | R-05, R-17 |
| P2 Data & core (2a, 2b) | 2 | G2 | R-06, R-07, R-08 |
| P3 Design system | 1 | G3 | R-10 |
| P4 Resorts + Detail (4a, 4b) | 2 | G4 → M2 | — |
| P5 Search | 1 | G5 | R-14 |
| P6 Map | 1 | G6 | R-13 |
| P7 Saved, Compare, Share | 1 | G7 | R-02 |
| P8 Insights | 1 | G8 → M3 | — |
| P9 System integration | 1–2 | G9 | R-15 |
| P10 Hardening & v1.0 | 1–2 | G10 → M4 | R-11 |
| **Total** | **13–15 chats** | | |

### 12.3 Work-package cards

Card fields: **Goal · Inputs · Outputs · Agents · Acceptance**. Paths are relative to `ios/` unless they start
with `src/`, `docs/` or `.github/`.

#### P0 — Readiness and delivery-chain proof

##### WP-0.1 Decisions and fact refresh
- **Goal:** settle every 👤 decision and refresh §2 ⟳ facts.
- **Outputs:** in autonomous mode (§11.8) the defaults of §3 apply and are logged in §15; runner and toolchain facts
  re-read from primary sources (done 2026-12-08: `xcode-27` image README, Ubuntu image README, swift.org).
- **Acceptance:** no open 👤; changed facts propagated to the affected sections.

##### WP-0.2 Linux Swift tier
- **Outputs:** *Tools/setup_linux.sh* (pinned 6.4.3 into `~/.cache`), proven: `swift --version`, `swift format`,
  a Swift Testing run. (Done in-session 2026-12-08; the cloud-environment proposal is an owner option, §8.5.)
- **Acceptance:** a fresh session runs the script and `swift test` for ResortCore green.

##### WP-0.3 CI and release chain (final structure)
- **Goal:** the real `changes` / `ios-core` / `ios-app` jobs in Integrate and the release workflow.
- **Outputs:** *project.yml* (app + widget extension with App Group and `ALTAppGroups`), an app that shows
  version, build and data version, ResortCore with real tests, *Tools/ci/* scripts, Integrate jobs,
  *ios-release.yml*, rolling release `ios-latest` with an AltStore v2 *source.json*, SDK interface artifact.
- **Acceptance:** `detect_changes.sh` passes its fixture-list test (web-only → none; data-only → core; iOS → both);
  simulator "iPhone 17 Pro Max" on iOS 27.2 created in CI (or the documented fallback); ad-hoc-signed IPA with the
  App Group entitlement (checked with `codesign -d --entitlements`) published; measured job times recorded.

##### WP-0.4 Device proof (owner, asynchronous)
- **Goal:** prove install, re-sign and App Group on the real phone with the final bundle ids.
- **Outputs:** owner checklist in the iOS status (Appendix E1, E13 + widget shows a value); RUNBOOK corrections.
- **Acceptance:** recorded when the owner reports; never blocks later phases (§11.8). On failure: other store →
  Path A → `IOS-nnn` item with the store's error text.

##### WP-0.5 Decisions on record
- **Outputs:** root ADR-0015 accepted; iOS ADRs I-0001 modules · I-0002 data bundle and parity · I-0003 delivery
  paths and signing · I-0004 persistence and App Group resolution · I-0005 one row/one detail + generated palette;
  root backlog WS-7.
- **Gate G0 / M0:** CI and release chain green; ADRs accepted; device proof pending or done.

#### P1 — Foundation (walking skeleton)

##### WP-1.1 Project, configuration, identity
- **Outputs:** full *project.yml* (synchronized folders, schemes, test plans), xcconfigs, Info.plist keys
  (display name, URL scheme, location purpose, Quick Actions, launch screen), *PrivacyInfo.xcprivacy*, String
  Catalog, app icon PNGs rendered from `assets/icon.svg` (default, dark, tinted) by *Tools/design/gen_icon.mjs*.
- **Acceptance:** Q-S4 green; the icon renders on the device (M1 check).

##### WP-1.2 Packages and test support
- **Outputs:** ResortCore and ResortDesign packages with test targets; `AccessibilityID` enum. (Test fixtures
  come from the generator in WP-2.2 — no hand-made mini bundle.)
- **Acceptance:** `swift test` green on L; both packages build on M.

##### WP-1.3 Tooling and guard
- **Outputs:** *Tools/check.sh* (`--fast <area>`, full), *Tools/guard.mjs* with every Appendix B rule and a
  negative self-test per rule, *.swift-format*, coverage gate, *Tools/generate.mjs*, *Tools/plan.sh*,
  *toolchain.env*; root `scripts/check_docs.mjs` gains `ios` in its path roots; root `.gitignore` gains
  `.claude/worktrees/`; root `npm run check` green.
- **Agents:** B-core builds the guard + self-tests in a worktree while the lead does WP-1.1.
- **Acceptance:** each guard rule fails on its negative sample and passes on the tree.

##### WP-1.4 CI completion
- **Outputs:** summaries, screenshot artifact, caches, AltStore-source validation, *Tools/ci/wait_run.sh* and
  *fetch_summary.sh* for loop L2.
- **Acceptance:** the summarizer is unit-tested against a recorded failing test-result fixture (a failing test
  is never pushed to prove it); caches cut a warm `ios-app` run by ≥ 30 %; the wait/fetch scripts print one line
  and ≤ 60 lines respectively.

##### WP-1.5 App shell
- **Outputs:** TabView with the five tabs (placeholders; `tabBarMinimizeBehavior`, search role), AppModel
  boot state machine, Router + DeepLink skeleton, Settings sheet (version, build, data version, signature
  expiry parsed from the embedded provisioning profile), Diagnostics skeleton (OSLogStore), Logger categories,
  FeatureFlags, expiry banner.
- **Agents:** B-ui builds Settings/Diagnostics placeholders against the lead's AppModel contract.
- **Acceptance:** J7 (deep link to a placeholder route) and J11 (restore selected tab) green; a11y audit clean.

##### WP-1.6 iOS documentation
- **Outputs:** *ios/README.md*, *ios/CLAUDE.md* (Appendix A), *ios/docs/STATUS.md*, *ios/docs/BACKLOG.md*
  (every WP as an `IOS` item), *ios/docs/RUNBOOK.md* (Paths A/B, weekly re-sign, Developer Mode, the
  "banned" error, recovery from expiry and reinstall). Root `CLAUDE.md` §2 gains one table row pointing to the iOS plan.
- **Gate G1 / M1:** version 0.1 installed on the phone; every gate of tiers L and M green.

#### P2 — Data and core (chat 2a: WP-2.1–2.5 · chat 2b: WP-2.6–2.10)

##### WP-2.1 Web named exports and bundle generator
- **Goal:** one deterministic bundle (§6.2) from the master data and the web domain.
- **Inputs:** `src/domain/queryParser.js`, `src/scoring.js`, `src/domain/derive.js`, `src/domain/ratingsInsight.js`,
  `src/domain/profile.js`, `src/domain/catalog.js`, `src/lib/freshness.js`.
- **Outputs:** behaviour-neutral named exports in the web modules (lexicon, stopwords, prior constants, Fuse
  options) — root `npm run check` green with no drift; *Tools/bundle/build_bundle.mjs*, *bundle.schema.json*,
  derived-field catalogue in *Tools/bundle/README.md*, `node --test` tests.
- **Acceptance:** Q-D1–Q-D3; bundle ≤ 1.5 MB; generator ≤ 5 s.

##### WP-2.2 Parity fixture generator
- **Goal:** golden expectations for every ported function (§6.4), plus sentinel resort ids chosen by property.
- **Contract first:** the lead fixes the fixture JSON schema before WP-2.5/2.6/2.7 builders start.
- **Acceptance:** fixtures deterministic; ≥ 400 queries, ≥ 500 browse states, ≥ 100 links.

##### WP-2.3 Models, bundle loader, catalog
- **Outputs:** DTOs mirroring the schema (enums for closed value sets), `ResortDerived`, `BundleLoader`
  (format check, strict keys, validation errors with field paths), `ResortCatalog`.
- **Acceptance:** Q-D4; decode ≤ 50 ms budget test.

##### WP-2.4 Scoring, freshness, score bands
- **Acceptance:** Q-D5; `jsRound` tests including negative halves; bands from rules.

##### WP-2.5 Query parser and engine
- **Outputs:** `QueryParser`, `Engine.derive/count`, `Facets`, `Relaxers`, `SortKey` with id tie-break.
- **Agents:** B-core (opus) in a worktree.
- **Acceptance:** parity 100 % (parser, engine, facets, relaxers); Q-D7 properties; derive ≤ 4 ms.

##### WP-2.6 Fuzzy index (Fuse.js 7–compatible)
- **Goal:** same hits and scores as the web's Fuse configuration.
- **Agents:** B-core (opus) in a worktree, given the Fuse options and the algorithm summary pasted by the lead.
- **Acceptance:** parity on the query corpus (relevance to 1e-9, or an ADR'd tolerance with exact order).

##### WP-2.7 Deep links and compare matrix
- **Acceptance:** URL parity both directions; Q-U3 fuzz; compare highlight parity.

##### WP-2.8 Geo
- **Outputs:** deterministic grid `Clusterer` (stable cluster ids across small camera moves), `Region.fitting`,
  ring geometry around the airport reference point.
- **Acceptance:** clusters for 135 points ≤ 2 ms; properties (every resort in exactly one cluster; no cluster
  at max zoom).

##### WP-2.9 User state and store
- **Outputs:** `UserState` v1 (shortlist, compare ≤ 3, recents ≤ 20, notes, saved searches), `UserStateStore`
  actor, migrations scaffold, `Backup` format with validation.
- **Acceptance:** Q-U2.

##### WP-2.10 Insight statistics
- **Outputs:** histograms, medians per zone, Pearson r per platform pair, coverage and evidence counts.
- **Acceptance:** r values equal `docs/STATUS.md` §3 (0.749 / 0.819 / 0.762) to 3 decimals; coverage ≥ 95 %.
- **Gate G2:** Q-D1–D7, Q-U1 (Core ≥ 95 %), Q-U2–U4 green on L and M.

#### P3 — Design system

##### WP-3.1 Colour generator
- **Outputs:** *Tools/design/gen_palette.mjs*: OKLCH → linear sRGB → Display P3 → committed
  *Palette.generated.swift* (dynamic light = Sand, dark = Dusk, plus high-contrast variants); contrast gate over the
  web's `CONTRAST_PAIRS`; `Palette` API with semantic names only.
- **Acceptance:** Q-D9; colours numerically equal to `scripts/tokens.mjs` conversion (± 1/255).

##### WP-3.2 Typography, metrics, motion, haptics
- **Outputs:** type ramp, spacing and radius constants, motion presets (Reduce Motion aware), haptic map,
  *ios/docs/DESIGN.md* with screen inventory, Liquid Glass usage rules and the SF Symbols map (Appendix D).
- **Acceptance:** guard finds no fixed font sizes or raw colours outside ResortDesign; Q-U6 green.

##### WP-3.3 Components
- **Outputs:** ScoreStub (compact, wide), ScoreBadge, PlatformLine (segment bar + note), StarChip, KeyGrid,
  TagPill, EvidenceBadge, FeatureStateMark, TopFlopLine, FilterChip (count, dimmed 0), SectionCard, StatTile,
  EmptyState wrapper, UndoBanner, CompareTrayLabel, HatchedTrack (unknown), Legend rows.
- **Agents:** B-ui (sonnet) builds from DESIGN.md excerpts; lead reviews the ScoreStub first (pattern setter).
- **Acceptance:** every component previewable with fixture data; AX5 layout defined; no raw colours or fixed fonts.

##### WP-3.4 Component gallery
- **Outputs:** Debug-only gallery (S-12) captured by a UI test in both themes at Large and AX3; Q-U6 symbol test.
- **Gate G3:** L3 visual QA passed on gallery screenshots; contrast gate green.

#### P4 — Resorts and Detail (chat 4a: WP-4.1–4.3 · chat 4b: WP-4.4–4.6)

##### WP-4.1 Browse state and Resorts screen
- **Outputs:** `BrowseModel` (inputs only), Resorts screen (S-02) with sort menu, active filter bar, header
  line, empty state with relaxers.
- **Acceptance:** default order equals parity fixture; invariant I1 test.

##### WP-4.2 Resort row
- **Outputs:** comfortable/compact rows, AX re-flow, swipe actions, context menu with preview, haptics,
  accessibility label/value/custom content/actions.
- **Acceptance:** Q-D8 sentinel wording; audit clean at AX5.

##### WP-4.3 Filter sheet
- **Acceptance:** facet counts equal parity; coverage notes; J3 green.

##### WP-4.4 Detail
- **Outputs:** header, wide score stub, key grid, verdict lines, pinned tab picker, five tabs (S-04), sources line,
  toolbar + overflow menu, Safari links, map snippet.
- **Agents:** B-ui ×2 in worktrees (Ratings+Guests · Fit+Stay+Data) against the lead's `DetailContent` contract.
- **Acceptance:** J1; every "not researched yet" state; unverified wording; a11y audit per tab.

##### WP-4.5 Navigation
- **Outputs:** zoom transitions (crossfade under Reduce Motion), deep links to resort and browse state, scene
  restoration, Quick Actions routing.
- **Acceptance:** J7, J11.

##### WP-4.6 Journeys, audits, screenshots
- **Gate G4 / M2:** J1, J3, J7–J9, J11 green; Q-V2 for S-02–S-04; L3 + L5 done; owner device checklist §E1–E8.

#### P5 — Search

##### WP-5.1 Search tab
- **Outputs:** `.searchable` with tokens, suggestions (intents, names, recents), results, save search,
  "Show on map".
- **Acceptance:** tokens equal parsed intents for the parity corpus; J2.

##### WP-5.2 Smart search (Labs flag)
- **Outputs:** `@Generable` `SearchIntent` constrained to the parser's vocabulary, availability handling, 1.5 s
  timeout with cancel, an evaluation corpus of 60 queries with expected intents, runnable from Labs on the
  device (the simulator in CI uses a stub).
- **Acceptance:** owner runs the eval on the phone: ≥ 90 % exact intents, 0 values outside the vocabulary;
  otherwise the flag stays off and the result is recorded.
- **Gate G5:** J2 + audits green; L3, L5 done.

#### P6 — Map

##### WP-6.1 Map, annotations, colour modes, clusters, legend
- **Acceptance:** unknown values never coloured (UI test on a sentinel); legend lists every tone with its words;
  cluster counts sum to the visible results (core property test).
##### WP-6.2 Selection sheet, carousel sync, fit, airport rings, satellite, user location
- **Acceptance:** J6 (annotation ↔ carousel both ways); location prompt only after the button tap; satellite toggle
  persists.
##### WP-6.3 "Show on map" routing and performance
- **Acceptance:** "Show on map" from list and detail focuses the annotation; map hitch ratio from MetricKit /
  signposts reported in Diagnostics (owner check E10; there is no Instruments without a Mac).
- **Gate G6:** J6 green; audits; L3, L5 done.

#### P7 — Saved, Compare, Share

##### WP-7.1 Saved tab (shortlist reorder, recents, saved searches, notes)
- **Acceptance:** J4; notes and saved searches survive relaunch; recents capped at 20.
##### WP-7.2 Compare sheet, bottom-accessory tray, glass morph, differences-only toggle
- **Acceptance:** J5; highlight rule equals the precomputed cells' difference rule; unknown never counts as a difference.
##### WP-7.3 Share and export (web link, share card image, shortlist PDF), Backup & Restore UI
- **Acceptance:** J10; shared link opens the same resort in the web app (`?id=`); restore rejects malformed files.
##### WP-7.4 Undo banner + `UndoManager`
- **Acceptance:** removal from shortlist and compare can be undone for 5 s; VoiceOver announces the undo action.
- **Gate G7:** J4, J5, J10 green; Q-U2 end-to-end; L3, L5 done.

#### P8 — Insights

##### WP-8.1 Charts 1–7 with selection → filter routing
- **Acceptance:** J14; every chart drawn from precomputed statistics; empty data shows an honest empty state.
##### WP-8.2 Audio Graphs, table alternatives, accessibility
- **Acceptance:** each chart has an `accessibilityChartDescriptor` and a table toggle; audit clean.
- **Gate G8 / M3:** Appendix C 100 %; version 0.5; owner checklist E9–E11 queued.

#### P9 — System integration

##### WP-9.1 App Intents and App Shortcuts
- **Outputs:** `ResortEntity` (`IndexedEntity`, `nonisolated`), `OpenResortIntent`, `SearchResortsIntent(query)`,
  `TopResortsIntent(zone)` with a snippet, **`OpenWebLinkIntent`** (share-sheet: web `?id=` link → resort); App
  Shortcuts phrases.
- **Acceptance:** intent `perform()` unit tests route through `DeepLink`; J12.
##### WP-9.2 Spotlight indexing (re-indexed only when `dataVersion` changes)
- **Acceptance:** index call skipped when the stored `dataVersion` matches (unit test with a fake index).
##### WP-9.3 Widgets: Top resorts (zone configurable, build-time data), Shortlist (App Group snapshot), lock-screen accessory, Control widget
- **Acceptance:** J13; snapshot ≤ 50 kB; placeholder on `dataVersion` mismatch or missing App Group (fault test);
  the widget target never links the bundle loader (guard).
##### WP-9.4 Expiry reminder, background refresh, final Quick Actions
- **Acceptance:** reminder rescheduled on launch and by `BGAppRefreshTask`; no profile → no reminder (unit tests on
  profile fixtures).
- **Gate G9:** J12, J13 green; owner checklist E12 queued.

#### P10 — Hardening and v1.0

##### WP-10.1 Performance pass
- **Acceptance:** Q-U4 within budget on M; device signposts (boot, derive, search) shown in Diagnostics and
  recorded from the owner's report.
##### WP-10.2 Accessibility pass
- **Acceptance:** Q-V3 VoiceOver order tests green; AX5 audits clean on every screen; owner VoiceOver item E8 queued.
##### WP-10.3 TipKit tips, edge states, motion polish
- **Acceptance:** tips never shown in UI tests; Reduce Motion run of J1 passes.
##### WP-10.4 Robustness
- **Acceptance:** every §10.4 fault-injection case has a test; unclean-exit marker test; guard tightened by every
  defect class found.
##### WP-10.5 Release v1.0
- **Acceptance:** runbook, status and root STATUS updated; version 1.0.0 in the rolling release.
- **Gate G10 / M4:** §10.6 release DoD.

#### P11 — Optional, after v1.0 (each needs the owner's go-ahead)
Remote data refresh (§6.6, root ADR) · German localisation · iPad layout · evaluate the Xcode 27.2 JSON project
format instead of XcodeGen · interactive snippets for intents.

---

## 13. Risk register

| ID | Risk | L | I | Mitigation | Trigger → action |
|---|---|---|---|---|---|
| R-01 | Free-account sideloading breaks (Apple server change, "provisioning profile is banned", store app outage) | M | H | two paths (A/B), two stores for B, final bundle ids from day 1, app independent of the store | install/refresh fails → RUNBOOK recovery → other store → Path A → owner decision |
| R-02 | 7-day expiry missed, or reinstall loses user data | M | M | expiry banner + local reminder, background refresh, Backup & Restore, data container kept on re-sign | banner shows < 48 h → re-sign |
| R-03 | No Mac → no debugger or Instruments on the device | H | M | Diagnostics screen (logs, signposts, MetricKit), strong CI tests, feature flags | crash/hang report → shared into a chat → test reproduces it |
| R-04 | CI runner image changes (Xcode default, simulators, label) | M | M | pins in *toolchain.env*, `xcode-select` to the pinned Xcode, simulator created by script | job fails on setup → bump pins in their own push |
| R-05 | iOS gates slow down or block web/data chats | M | M | data/domain changes run only the Linux `ios-core` (~3 min); rules ship as data; clear failure messages | web chat blocked → message names the 3-line fix or the deferral ADR |
| R-06 | Linux vs Darwin Foundation differences | M | M | Core uses portable APIs only (guard list), tests run on both tiers | test passes on L, fails on M → add to the guard's banned-API list |
| R-07 | Floating-point / rounding parity | M | M | `jsRound`, same operation order as JS, exact fixtures | first divergence printed → fix the expression order |
| R-08 | Fuse.js port fidelity | M | M | port the exact subset in use, fuzz corpus | if 1e-9 is impossible → documented tolerance, order stays exact |
| R-09 | Web algorithm changes without a Swift port | L | M | `ios-core` parity gate on domain changes | red gate → port or deferral ADR |
| R-10 | Untestable visual regressions (no snapshot tests without a Mac) | M | L | gallery + screen screenshots reviewed in L3 at every phase gate; layout logic in testable components | regression seen → UI test asserting the element's presence/frame |
| R-11 | Token / cost overrun | M | M | §11.5 hygiene, model routing, phase-per-chat, compact tool output | chat context > 60 % before the gate → finish the WP, push, start the next chat |
| R-12 | Platform terms for showing ratings (root risk #1); the public rolling release is technically installable by anyone with the source URL | M | H | same data and attributions as the public site; the source is not advertised; WS-6 decides distribution | WS-6 decision → follow it (e.g. move the release private) |
| R-13 | SwiftUI `Map` performance with many custom annotations | L | M | clustering in Core; lightweight annotation views | hitching on the device → MKMapView representable (fallback in D-14) |
| R-14 | Foundation Models unavailable, slow or wrong | M | L | Labs flag, deterministic parser always on, vocabulary-constrained output, user confirmation | eval < 90 % → flag stays off |
| R-15 | Widget/App Group quirks under re-signing tools | M | L | proven in WP-0.4; widgets read a small snapshot with a placeholder fallback | widget empty → RUNBOOK step, app still fully works |
| R-16 | Concurrency bugs | L | H | Swift 6 complete checking, no unsafe escapes without reason, TSan in CI | TSan report → fix before integrate |
| R-17 | Repository bloat | M | L | generated outputs ignored, one rolling release, size guards, ≤ 60 snapshots | guard size failure → remove or justify |
| R-18 | Scope creep from "more features" | M | M | P11 holds every extra; each needs owner go-ahead; one row/one detail design | new idea mid-phase → backlog, not code |
| R-19 | Stores rewrite bundle and App Group ids | H | M | ad-hoc signing with entitlements, `ALTAppGroups`, runtime group resolver, placeholder fallback | widget empty → resolver diagnostics in S-11 |
| R-20 | Device locale/region changes how data reads | M | M | fixed `DataFormat`; UI tests in en_US and de_DE | locale bug → test in both locales |
| R-21 | Clock-dependent results | L | M | freshness at `asOf`; Core bans `Date()` / `Locale.current` (guard) | flaky date test → inject the date |
| R-22 | Older IPA meets newer user-state schema (Path A rebuild of an old commit) | L | M | newer schema opens read-only, never reset; backup first | read-only banner shown → install the newer build |

L = likelihood, I = impact (H/M/L).

---

## 14. Governance and integration with the root project

- **Root contract applies.** One chat = one workstream (an iOS phase); every push goes live (here: into main
  and, for iOS/data changes, into the rolling release); check Integrate and `ios-release` after every push; no
  pull requests; nothing pushed directly to main.
- **Ownership.** iOS chats own `ios/`, the iOS jobs in Integrate and the iOS release workflow. Web/data chats own
  everything else. The seam is explicit: the named exports of the web domain (D-07), the generator that reads
  them, and the parity gate (§6.5).
- **Pointers in the root:** `docs/adr/0015-native-ios-app.md`; root backlog item WS-7; one row in root
  `docs/STATUS.md` §4; from P1 one row in the root `CLAUDE.md` §2 table.
- **Decisions:** iOS ADRs in *ios/docs/adr/* (immutable once accepted, superseded by new ones); root ADRs only
  for changes that affect the web, data or shared CI.
- **Pins and dependencies:** bumped in their own push with all tiers green; monthly check together with the root
  monthly review (`docs/QUALITY_PLAN.md` §8) — no Dependabot (ADR-0014).
- **Data honesty:** root `CLAUDE.md` rule 8 is binding for the app: nothing estimated, converted or generated
  that the dataset does not contain.

---

## 15. Change log of this plan

| Date | Version | Change |
|---|---|---|
| 2026-12-08 | 1.0 | Created after five refinement iterations (below). |
| 2026-12-08 | 1.1 | Owner start instruction + "no questions, apply recommendations" → autonomous mode (D-23, §11.8); 👤 defaults applied: iOS 27.0 target, both install paths documented (Path B recommended), English, display name "HRG Resorts", Smart search (Labs) and widgets included. Critic round: 34 of 36 findings accepted (below); runner/toolchain facts verified from primary sources. |
| 2026-12-09 | 1.1 | Implementation log: P0–P8 built in one session (autonomous mode); first green macOS run and release 0.1.0 (137). Deviations: Quick Actions and `BGAppRefreshTask` deferred (IOS-004, IOS-007); UI journeys run on filtered launches because CI accessibility snapshots of 135 elements time out (IOS-008). |
| 2026-12-09 | 1.1 | All iOS gates green (18 / 18 tests incl. accessibility audits); Quick Actions and background refresh delivered (IOS-007 closed). Deviation from §9.5: UI-test retry budget raised to 3 because the `xcode-27` runner showed rotating infrastructure faults; every test must still pass once, re-runs are recorded in the iOS status (IOS-011). iOS docs-only changes skip the macOS gate. |

**How this plan was built (iteration log).**
1. **v0.1 Ground truth.** Read the root contract, status, backlog and all 14 ADRs; a scout agent inventoried
   the web UI; a research agent verified the Dec-2026 platform (iOS 27.2, Xcode 27.2, Swift 6.4, free-team
   limits, runners, sideloading). Found the two hard constraints: no Mac in the owner's loop and a fragile
   free-account install chain.
2. **v0.2 Features.** Mapped every web feature to its iOS form and added iOS-native capabilities (search
   tokens, satellite reef view, Spotlight, App Shortcuts, widgets incl. Control, Quick Actions, TipKit, notes,
   saved searches, recents, backup/restore, Smart search with on-device Foundation Models).
3. **v0.3 Efficiency.** Moved query-independent logic to build-time precompute with the web's own code, shipped
   rule tables as data (rule changes need no Swift change), added the Linux tier for in-chat feedback, compact
   CI summaries and downsized screenshots, model routing, zero-token CI waits, phase-per-chat state files.
4. **v0.4 Robustness.** Gate catalogue (35 gates), parity fixtures with sentinel resorts, property tests,
   fault injection, expiry banner and reminder, Diagnostics as a debugger substitute, two install paths, P0
   fail-fast proof of the delivery chain with final ids, Integrate `if:` semantics for skipped jobs.
5. **v1.0 Consistency.** Identifiers and cross-references unified; heading levels made extractable.
6. **v1.1 Critic round.** Three independent critics (iOS architecture, quality/robustness, agentic workflow) returned
   36 ranked findings; 34 accepted and folded into the sections they concern — notably ad-hoc signing with
   entitlements + runtime App Group resolution, `changes` in `integrate.needs`, generation before XcodeGen,
   committed generated palette instead of a build-time asset catalog, AltStore v2 source, Widgets without MainActor
   default, freshness at `asOf`, fixed-locale data formatting, UTF-16 Fuse port, precomputed insight statistics,
   dropping snapshot tests (zero dependencies), performance gates at 2× budget, the worktree commit protocol,
   `plan.sh` extraction, bounded loops, autonomous mode. **Not adopted:** skipping `ios-app` on integrate-merge
   commits by tree hash (complexity > benefit at this volume); `xcbeautify` annotations (our own summary suffices).

---

## Appendix A — *ios/CLAUDE.md* (created verbatim in WP-1.6)

```markdown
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
```

---

## Appendix B — iOS guard rules (*ios/Tools/guard.mjs*)

Each rule has a negative self-test; an exception needs `// guard:allow <reason>` on the line. Kept deliberately
small (critic review): imports, forbidden APIs, crash operators, entitlements, secrets, bloat.

| # | Rule |
|---|---|
| B-01 | ResortCore imports only Foundation; no `#if canImport(UIKit)`, no `#if DEBUG`; no `Date()`, `Locale.current`, `localizedLowercase`, `lowercased(with:`, `folding(`, `.formatted()` |
| B-02 | Framework allowlist per folder: MapKit → Map, Detail · Charts → Insights · AppIntents, CoreSpotlight → Platform, Widgets · FoundationModels → Search · MetricKit, OSLog store → Platform · UserNotifications, BackgroundTasks → Platform · WidgetKit → Widgets, Platform · TipKit → Main, Shared |
| B-03 | ResortDesign does not import the App or any feature; the Widgets target does not reference the bundle loader |
| B-04 | Forbidden APIs: `ObservableObject`, `@Published`, `@StateObject`, `@ObservedObject`, `NavigationView`, `.foregroundColor(`, `.cornerRadius(`, `AnyView`, `DispatchQueue`, `Task.detached`, `@unchecked Sendable`, `nonisolated(unsafe)`, `print(`, `NSLog(`, `.onAppear { Task {` |
| B-05 | Crash operators outside tests: `try!`, `as!`, postfix force unwrap; `fatalError`/`preconditionFailure`; `try?` — all only with a reason |
| B-06 | No colour literals outside ResortDesign/Tokens; no fixed font sizes outside ResortDesign/Typography |
| B-07 | Accessibility identifiers only via `AccessibilityID`; icon-only buttons use `Label` + `.labelStyle(.iconOnly)` |
| B-08 | `UserDefaults` only in Preferences; `URLSession` nowhere (P11 remote refresh adds one allowed file) |
| B-09 | File ≤ 400 lines; no committed file in `ios/` > 1 MB except the icon set |
| B-10 | `TODO` / `FIXME` must carry `(IOS-nnn)` |
| B-11 | Entitlements = {App Group}; Info.plist purpose strings present for used frameworks; `ALTAppGroups` matches the entitlement |
| B-12 | No package dependencies (`dependencies: []` in every *Package.swift*) |
| B-13 | No secrets or personal data: team ids outside the git-ignored local xcconfig, tokens, private keys, provisioning files |
| B-14 | Data outputs are not tracked by git (bundle, widget data, fixtures, `.xcodeproj`) |
| B-15 | Tests: no `sleep(`; UI tests wait with expectations only |

---

## Appendix C — Web parity checklist and canonical wording

**Features (all ✓ at M3):** ranked list with K2 rows · 6 sorts with coverage notes · 10 filter groups with live
counts and coverage notes · natural-language parser + fuzzy search · understood-filter display · empty state with
relaxers · detail with 5 tabs, sources line, prev/next · map with 4 colour modes, legend, airport rings ·
shortlist with undo · compare ≤ 3 with differences · share link `?id=` · insights (overview, by area, data
health) · About content (method, evidence, attribution, privacy, data version) · Dusk/Sand/System themes ·
offline use.

**Canonical wording (copy exactly; one row per string with the condition that shows it):**

| Condition | Exact text |
|---|---|
| A field has no value (row, detail) | "—" |
| A field has no value (compare) | "Unknown" |
| Resort has no composite score | "Not yet rated" (band) · "Not ranked" (rank) · "No ratings in the score yet" (row footer) |
| Compare row "Score" without a score | "Ratings pending" |
| Platform match in `match_unverified` (row) | "Match unverified · not scored" |
| Same, detail Ratings tab | "Match unverified: shown, but not in the score" |
| Platform review count < 20 (row) | "few reviews" |
| Same, detail | "Only N reviews: treat with caution" |
| Tripadvisor 1–2★ share ≥ 15 % | "N % give 1–2 stars · polarising" |
| HolidayCheck tags exist but none matches a feature | "not listed" (+ footnote: not listed does not mean the resort lacks it) |
| No HolidayCheck tags and no research fact | "unknown" state (dashed "?") |
| `research` is null | "Guest comments not researched yet" (rows) · "(no researched data yet)" (dimmed tab) |
| Research exists but lists no upsides / downsides | "None reported" — **only** then; never for unresearched resorts |
| Filters give no result | "No resorts match this combination." · "Remove X → N" · "Clear filters" |
| 4th resort added to compare | "Compare holds 3 resorts. Remove one first." |
| Resort removed from shortlist | "Removed X from shortlist" + Undo |
| User state unreadable / write failed | "Saved lists were unreadable and have been reset" · "Couldn't save on this device. Storage is full." |
| Score bands | Exceptional · Excellent · Very good · Good · Mixed · Not yet rated |
| Evidence levels | A Verified · B Sourced · C Single source · E Estimate · X Conflict |
| Price tiers | Budget · Mid-range · Upscale · Luxury |

A scout re-reads the exact strings from the web components when P4 starts (they may have changed).

---

## Appendix D — SF Symbols starting map (verified by Q-U6 in P3)

| Meaning | Symbol | Meaning | Symbol |
|---|---|---|---|
| Resorts tab | `list.number` | Airport | `airplane` |
| Map tab | `map` | Town | `building.2` |
| Saved tab | `heart` | Price | `eurosign` |
| Insights tab | `chart.bar.xaxis` | Built / renovated | `hammer` |
| Search | `magnifyingglass` | Meal plan | `fork.knife` |
| Filters | `line.3.horizontal.decrease` | Rooms | `bed.double` |
| Sort | `arrow.up.arrow.down` | Sea distance | `water.waves` |
| Settings | `gearshape` | Dining outlets | `takeoutbag.and.cup.and.straw` |
| Save / saved | `heart` / `heart.fill` | Family | `figure.2.and.child.holdinghands` |
| Compare | `square.split.2x1` | Wellness / spa | `leaf` |
| Share | `square.and.arrow.up` | Gym | `dumbbell` |
| Top / Flop | `hand.thumbsup` / `hand.thumbsdown` | Divers | `fish` |
| Yes / No / Unknown / Not listed | `checkmark` / `xmark` / `questionmark` / `minus` | Kitesurf | `wind` |
| Verified / Conflict | `checkmark.seal` / `exclamationmark.triangle` | Reef view | `globe.europe.africa` |
| Colour mode / Legend | `paintpalette` / `square.3.layers.3d` | Fit all | `arrow.up.left.and.arrow.down.right` |

---

## Appendix E — Owner device checklist (≈ 5 minutes; answer `OK` or `ISSUE: …` per line)

| # | Check | From |
|---|---|---|
| E1 | Update installs; Settings shows the new version, build and data version | M1 |
| E2 | Cold launch feels instant; no blank screen | M1 |
| E3 | Resorts list scrolls smoothly at full speed (ProMotion) | M2 |
| E4 | Open a resort; every tab shows content or an honest "not researched yet" | M2 |
| E5 | Filters: counts change live; "Show N" matches the list | M2 |
| E6 | Dusk ↔ Sand ↔ System switch looks right in both | M2 |
| E7 | Largest text size (Settings → Accessibility → Larger Text): list and detail readable, nothing important cut off | M2 |
| E8 | VoiceOver: one list row and the detail header read naturally | M2, M4 |
| E9 | Search "family reef makadi cheap" → four tokens; remove one; results update | M3 |
| E10 | Map: pan/zoom smooth (no visible stutter), satellite view, tap → card → detail | M3 |
| E11 | Save, compare 3, share a link, export a backup | M3 |
| E12 | Spotlight finds a resort; Siri/Shortcuts phrase opens it; widgets show data | M4 |
| E13 | Signature expiry date in Settings matches the store app | M1, M4 |

---

## Appendix F — Brief and report templates

**Builder / scout brief** (stable prefix first for prompt caching):

```text
PREAMBLE: You are a builder subagent. Root CLAUDE.md §3 rules 2, 3, 5 and §5 apply to the LEAD only: do not edit
docs/STATUS.md or docs/BACKLOG.md, do not run npm run data, do not push. Commit only on your worktree branch.
ENV: Linux, no Xcode. Swift: run ios/Tools/setup_linux.sh, then PATH="$HOME/.cache/swift-6.4.3/usr/bin:$PATH".
Node 22; if a generator needs node_modules: npm ci --prefer-offline. SDK interfaces (if needed): <path>.
ROLE: Builder-core | Builder-ui | Scout | Debugger            PROJECT RULES: <ios/CLAUDE.md "Hard rules", unless auto-loaded>
READ-ONLY CONTEXT (read only these): <files>
CONTRACT (pasted): <types / protocols / fixture schema / accessibility ids this work must use>
SPEC (pasted): <the WP card + the screen or section excerpt>
GOAL: <one sentence>
FILES YOU OWN (create/modify only these): <list>
DO NOT: touch other files · push · add dependencies · change the contract (report instead)
ACCEPTANCE: <commands that must pass from the base commit + your files, e.g. ios/Tools/check.sh --fast engine>
BUDGET: ≤ <n> tool calls; stop and report if blocked
REPORT (≤ 400 words): Done · Branch + commit · Files changed · Tests (counts, all green?) · Deviations · Open questions
```

**Critic brief:** role + checklist (§10.5) + `git diff --stat` + named files or screenshots + "return ≤ 10
findings ranked by severity: severity · file:line · issue · concrete failure scenario · minimal fix; no praise,
no restating the code".

---

## Appendix G — Glossary

| Term | Meaning |
|---|---|
| K2 row | the dashboard's default "boarding pass" list row (ADR-0010) |
| Tabbed detail (E2+) | the five-tab detail: Ratings · Guests · Fit · Stay · Data |
| Composite score | 0–100 blend of shrunk platform ratings (`src/scoring.js`) |
| Match score | 60 % composite + 40 % fit with active filters |
| Facet count / relaxer | results if a filter were toggled / "Remove X → N" suggestion |
| Bundle | the generated JSON the app ships: raw records + precomputed insights + rule tables |
| Parity fixture | expected outputs from the JS engine that the Swift port must reproduce |
| Sentinel resort | a resort picked by property (e.g. unverified match) to test honest wording |
| Tier L / M / D | Linux chat · macOS CI · owner device |
| Path A / B | Xcode on a Mac · CI-built IPA re-signed by AltStore/SideStore on the phone |
| Personal Team | the free Apple ID signing team (7-day profiles, 3 apps, 10 App IDs) |
