# ADR-0012 — Data-quality gate in every build

**Status:** accepted (2026-12-08)

## Context
The schema validates each record in isolation. Cross-file errors were invisible: 9 orphaned Tripadvisor aliases
survived resort removals, the coverage report showed HolidayCheck at 0 % instead of 93 %, and 11 level-A
facts rested on chain homepages. None failed a check.

## Decision
`npm run data` ends with `workflows/dq_check.mjs`:
- **Hard rules** (fail the build, CI and every Action that rebuilds data): identity, referential integrity,
  platform-listing uniqueness, validity of ratings and counts, rating lineage, reproducibility of every
  composite score, and a complete data catalogue.
- **Soft metrics** with targets (never fail; reported): completeness, cross-platform agreement, disagreement
  outliers, thin ratings, evidence grading, research warning classes.
- **Generated, deterministic outputs:** `docs/generated/DATA_QUALITY.md` (scorecard, findings, lineage manifest
  with input content hashes, data catalogue) and `docs/generated/DATA_DICTIONARY.md` (from the schema).
  Both are under the reproducibility gate.
- The research validator enforces the rubric's level-A definition (own page, or ≥ 2 independent sources;
  chain homepages and shared-feed sites do not qualify) and flags duplicate sources.

## Consequences
- A data defect class found once becomes a rule, not a one-off fix.
- Promoting a soft metric to a hard rule (e.g. "0 grading findings") is a later decision, once the data meets it.
