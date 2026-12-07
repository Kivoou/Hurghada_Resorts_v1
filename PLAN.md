# Plan and status

Research and dashboard plan (v3), with what is done. Gates must pass before the next phase counts as finished.

| Phase | Goal | Status |
|---|---|---|
| 0A Decisions | UI language, legal notice, photos, freeze list, review window | Done by default: English UI, **no** photos, list frozen, 24-month window. Legal notice **open** (needs operator details) |
| 0B Feasibility | Which sources can be read | Done: Tripadvisor/HolidayCheck blocked; hotel facts only via search summaries (see `RESEARCH_TRACKER.md`) |
| 1 Foundations | Frozen list, record format, validator, coverage, data version | ✅ Done (34 unit tests) |
| 2 Automatic data | Google fetch, 300 m + name match, 30-day expiry, distances | ✅ Built. ⏳ First live fetch needs the manual workflow run |
| 3 Pilot | 5 resorts + dashboard sections | ✅ Done; not independently re-checked (see `QA_REPORT.md`) |
| 4 Batches | Research all 100 | ⚠️ 93 of 100 researched, 0 complete; 69 % level C; 44 level-A facts from official pages (11 resorts); second-source checks found no contradictions but little confirmation |
| 5 Dashboard | Sections, filters, sorting, search terms, evidence legend, About sheet | ✅ Done (20 UI tests) |
| 6 Quality check | Coverage, audit, accessibility, performance | ⚠️ Partly: see `QA_REPORT.md` |
| 7 Launch readiness | About page, attribution, privacy, README | ✅ Done except legal notice and real-iPhone test |
| 8 Maintenance | Manual refresh, re-research old values, rollback | ✅ Documented in `README.md` |

## Deviations from the first plan
- Research is stored in batch files keyed by OSM element (`workflows/research/batch-*.json`), not one file per resort.
- A dining category `restaurants` (total, type not stated) was added because most sources give only totals.
- Shared-feed sites (Expedia, Hotels.com, Travelocity, Orbitz) count as one source.
- Straight-line distances only; no driving estimate.
