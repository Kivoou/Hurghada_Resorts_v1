# I-0001 — Three modules: ResortCore → ResortDesign → App

**Status:** accepted (2026-12-08) · plan D-04, §5.1

ResortCore is Foundation-only and builds on Linux, so ~70 % of the logic (models, scoring, parser, engine, fuzzy
search, links, persistence) is tested inside the chat in seconds. ResortDesign holds SwiftUI components and the
generated palette; the App holds features. Boundaries are enforced by `ios/Tools/guard.mjs` (rules B-01–B-03).
