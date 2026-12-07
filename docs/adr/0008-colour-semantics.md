# ADR-0008 — Colour semantics and the Dusk default

**Status:** accepted

- **Themes:** Dusk, a dark pastel at bg 0.325 L in OKLCH (`#2e3443`), is the default. Sand is the light theme, and System follows the OS. `<html>` carries `data-theme` and the resolved `data-scheme`.
- **Contrast:** tokens are OKLCH triplets generated into `tokens.css`. `scripts/tokens.mjs` gates 50 pairs against WCAG 2.2 and APCA.
- **Colour modes:** map markers and row edges can be coloured by **beach**, **price**, **data completeness** or **score**.
  - Score is the default only when at least 30 % of resorts are rated; today 0 are.
  - An unknown value is never coloured: markers are dashed and row edges are hatched.
- **Text alongside colour:** every colour has a text or shape equivalent. The legend, the ScorePill's `role="img"` label and the evidence underlines (solid for verified or sourced, dotted for single source, dashed for rule-based estimate, wavy for conflict) carry it, and an e2e test checks every row.
