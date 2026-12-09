# I-0002 — Build-time data bundle and golden parity

**Status:** accepted (2026-12-08) · plan D-07, D-08, §6

`ios/Tools/bundle/build_bundle.mjs` imports the web domain read-only: query-independent insights are precomputed by
the web's own functions; rule tables ship as data; freshness is evaluated at the data version's date. Query-dependent
logic is ported to Swift and must equal the web engine on generated fixtures (`ios/Tools/bundle/fixtures.mjs`).
Data outputs are generated before every build and never committed.
