# Hurghada Resorts

Mobile-first resort finder for the Hurghada–Safaga coast: map + list, natural-language search, filters, offline-capable PWA.
Live: https://kivoou.github.io/Hurghada_Resorts_v1/ · Data/method: in-app **About this data**, `docs/generated/SELECTION.md`, `docs/generated/COVERAGE.md`, `docs/data/RUBRICS.md`.

**Start here:** `CLAUDE.md` (working contract) · `docs/STATUS.md` (current status) · `docs/BACKLOG.md` (open work) · `docs/README.md` (documentation map).

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # full gate: guard + lint + unit tests + data reproducibility
npm run guard        # architecture guard: layer boundaries, colour tokens, contrast
npm run test:unit    # data pipeline + domain tests (Node)
npx playwright test  # UI + redesign + PWA tests (iPhone profile, Chromium)
```

## Architecture

`src/domain` (pure logic, Node-tested) → `src/data` + `src/adapters` (dataset, storage, URL) → `src/store` (zustand) → `src/design` (OKLCH tokens, generated `tokens.css`) → `src/ui` (primitives) → `src/features` (map, browse, search, detail, decide, insights, about).
Design decisions: `docs/adr/`. Redesign summary, gates and deviations: `docs/design/REDESIGN_LOG.md`.

## Data operations

Every operation (rebuild, ratings fetches, API budgets, removals, research tools, incident handling) is in
**`docs/OPERATIONS.md`**. The short version: `npm run data` rebuilds everything and runs the quality gate;
paid API runs need the owner's go-ahead.

## Deploy / rollback

No pull requests, no manual merges (ADR-0014): every push to a `claude/*` branch is tested by **Integrate** and,
if green, moved into `main`; **Deploy** tests `main` again and publishes to GitHub Pages. Roll back by pushing a
revert commit. Details and the one-time token setup: `docs/OPERATIONS.md` §5.

## Before a public launch

- Check Google Places and Tripadvisor/HolidayCheck terms (storage, attribution, display of researched figures).
- An operator/legal notice (Impressum) may be required for a public site in Germany; it needs real operator details and is not included.
- Test on a real iPhone (this repo only tests Chromium with an iPhone profile).
