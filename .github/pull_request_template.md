## What and why

<!-- One workstream per PR (docs/BACKLOG.md). Name it: WS-n / ADR-nnnn / fix. -->

## Definition of done (CLAUDE.md §5)

- [ ] `npm run check` green (guard, lint, unit tests, data build + quality gate, reproducibility)
- [ ] `npx playwright test --trace off` green if the UI changed
- [ ] Generated files regenerated and committed (`npm run data`)
- [ ] `docs/STATUS.md` numbers updated; `docs/BACKLOG.md` item closed or re-scoped
- [ ] New or changed decision → ADR in `docs/adr/`
- [ ] Paid API calls spent: _none_ / _n Tripadvisor · n Google_ (ledger committed)

## Data impact

<!-- Paste the changed lines of docs/generated/DATA_QUALITY.md §2 (scorecard), or "none". -->
