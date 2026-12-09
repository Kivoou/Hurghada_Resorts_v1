# I-0005 — One row and one detail design; generated palette

**Status:** accepted (2026-12-08) · plan D-16, D-17

The app ships the web's default K2 row and five-tab detail (plus a compact density), not the six alternative
variants. Colours are generated from `src/design/tokens.js` into a committed, drift-checked Swift palette with
Sand (light), Dusk (dark) and Increase-Contrast variants, gated by the web's 50 contrast pairs.
