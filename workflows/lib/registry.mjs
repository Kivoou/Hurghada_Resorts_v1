/**
 * Data catalogue: every data file of the pipeline, declared once.
 *
 * Used by
 *   • workflows/remove_resorts.mjs  – which id-keyed files must lose an entry when a resort is removed
 *   • workflows/dq_check.mjs        – orphan/referential checks, lineage manifest (content hashes),
 *                                     generated catalogue in docs/generated/DATA_QUALITY.md
 *
 * Adding a data file without registering it here fails `npm run dq` (unregistered file check).
 *
 * key:  how entries are identified — 'id' (hrg-NNN), 'osm_ref' (node|way|relation/N), 'list' (array of
 *       records carrying id/osm_ref), 'ledger' (API call log), 'snapshot' (external raw data), 'other'.
 * role: 'source' (hand-maintained or fetched input), 'ledger', 'archive', 'output' (generated: never edit).
 * removable: entry is dropped (and archived) when its resort is removed.
 */
export const DATA_FILES = [
  // ---- identity
  { path: 'workflows/pinned.json', key: 'list', role: 'source', producer: 'select_resorts / pin_new_candidates.mjs', description: 'Frozen resort list: id ↔ OSM element. Ids never change or get reused.' },
  { path: 'workflows/excluded.json', key: 'list', role: 'source', producer: 'remove_resorts.mjs', description: 'OSM elements that must never be proposed again (with reason).' },
  { path: 'workflows/removed_resorts.json', key: 'list', role: 'archive', producer: 'remove_resorts.mjs', description: 'Everything dropped with a removed resort, restorable.' },
  // ---- external snapshots
  { path: 'workflows/osm/hotels.json', key: 'snapshot', role: 'source', producer: 'fetch_osm.mjs', description: 'OpenStreetMap hotels/resorts in the area (ODbL).' },
  { path: 'workflows/osm/coastline.json', key: 'snapshot', role: 'source', producer: 'fetch_osm.mjs', description: 'OpenStreetMap coastline polylines (ODbL).' },
  // ---- ratings
  { path: 'workflows/ratings.json', key: 'id', role: 'source', producer: 'fetch_ratings.mjs (Google, Tripadvisor APIs)', description: 'Platform matches, ratings, misses with reasons, Tripadvisor profile.', removable: true },
  { path: 'workflows/holidaycheck_scraped.json', key: 'id', role: 'source', producer: 'scrape_holidaycheck.mjs', description: 'HolidayCheck page data per resort.', removable: true },
  { path: 'workflows/holidaycheck_manual.json', key: 'osm_ref', role: 'source', producer: 'apply_holidaycheck.mjs / import_ratings.mjs', description: 'HolidayCheck values used by the build.', removable: true },
  { path: 'workflows/holidaycheck_manual.previous.json', key: 'osm_ref', role: 'archive', producer: 'apply_holidaycheck.mjs', description: 'Previous HolidayCheck values (pasted AI import), kept for the comparison report.' },
  { path: 'workflows/match_review.json', key: 'id', role: 'source', producer: 'hand-maintained', description: 'Doubtful platform matches; excluded from the composite score.', removable: true },
  { path: 'workflows/ta_aliases.json', key: 'id', role: 'source', producer: 'hand-maintained', description: 'Alternative Tripadvisor names (renames) for matching.', removable: true },
  { path: 'workflows/hc_aliases.json', key: 'id', role: 'source', producer: 'hand-maintained', description: 'Alternative HolidayCheck names for matching.', removable: true },
  // ---- research
  { path: 'workflows/research/', key: 'osm_ref', role: 'source', producer: 'research batches + apply_official / apply_audit', description: 'Researched facts and guest points with evidence levels (one file per batch).', removable: true },
  { path: 'workflows/curated_tags.json', key: 'list', role: 'source', producer: 'hand-curated (legacy)', description: 'Early curated tags; fallback only where research is missing.' },
  { path: 'workflows/short_phrases.json', key: 'other', role: 'source', producer: 'hand-maintained', description: 'Short display phrases for guest points.' },
  // ---- ledgers
  { path: 'workflows/ta_usage.json', key: 'ledger', role: 'ledger', producer: 'lib/ta_budget.mjs', description: 'Tripadvisor call ledger (hard cap 300 / rolling 7 days); git merges it as a union (scripts/merge_ledger.mjs).' },
  { path: 'workflows/google_usage.json', key: 'ledger', role: 'ledger', producer: 'lib/google_budget.mjs', description: 'Google Places call ledger; git merges it as a union (scripts/merge_ledger.mjs).' },
  // ---- configuration-like inputs
  { path: 'workflows/ratings_import/', key: 'other', role: 'archive', producer: 'owner paste', description: 'Raw imported rating tables (provenance).' },
  { path: 'schema/resort.schema.json', key: 'other', role: 'source', producer: 'hand-maintained', description: 'JSON Schema every output record must pass.' },
  // ---- outputs
  { path: 'src/data/resorts_master.json', key: 'list', role: 'output', producer: 'build_data.mjs', description: 'The dataset the app reads.' },
  { path: 'src/data/meta.json', key: 'other', role: 'output', producer: 'build_data.mjs', description: 'Data version and coverage summary.' },
  { path: 'exports/resorts_all_sources.json', key: 'other', role: 'output', producer: 'NONE (no generator yet — BACKLOG WS-5)', description: 'All three platforms per resort, full detail.' },
  { path: 'exports/resorts_all_sources.csv', key: 'other', role: 'output', producer: 'NONE (no generator yet — BACKLOG WS-5)', description: 'Flat export for spreadsheets.' },
];

/** Id-keyed files whose entry must leave with a removed resort: [key, path, indent]. */
export const SIDE_FILES = DATA_FILES
  .filter((f) => f.key === 'id' && f.removable && !['workflows/ratings.json'].includes(f.path))
  .map((f) => [f.path.replace(/^workflows\/|\.json$/g, ''), f.path, f.path.endsWith('match_review.json') ? 1 : 2]);
