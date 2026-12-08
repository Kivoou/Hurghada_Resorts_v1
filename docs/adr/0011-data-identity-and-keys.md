# ADR-0011 — Data identity: resort ids and OSM references

**Status:** accepted (2026-12-08) · records the model in use since 2026-12-07

## Context
Data files use two keys: `hrg-NNN` (ratings, HolidayCheck scrape, aliases, match review) and the OpenStreetMap
element `node|way|relation/N` (research batches, `holidaycheck_manual.json`). Research started before ids
were frozen, so it was keyed by the only stable identity then available. Two keys are safe only if the mapping
between them is enforced.

## Decision
- `hrg-NNN` is the **public identity**: frozen in `workflows/pinned.json`, never renumbered, never reused.
- The OSM reference is the **physical identity** (what the coordinates come from). A re-mapped OSM element is
  followed by the build and recorded; the `hrg` id does not change.
- `workflows/pinned.json` is the only place where the two meet. Every keyed file must resolve through it.
- Every data file is declared in `workflows/lib/registry.mjs` with its key type.
- Enforced by the data-quality gate (`workflows/lib/dq.mjs`): identity bijection, referential integrity in both
  key spaces, no resurrected removals, one platform listing per resort. Removal only via
  `npm run resort:remove`, which archives every keyed entry.

## Consequences
- No migration needed; the dual key is documented and machine-checked instead.
- New data files must be registered or `npm run data` fails.
- Re-keying research to `hrg` ids is possible later but buys nothing while the gate holds.
