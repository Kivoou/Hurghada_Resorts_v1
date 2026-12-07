#!/usr/bin/env node
/**
 * Build src/data/resorts_master.json and SELECTION.md.
 *
 *   1. Select resorts by fixed rules from the OSM snapshot      (select_resorts.mjs)
 *   2. Overlay curated tags + sources where a resort matches     (workflows/curated_tags.json)
 *   3. Merge platform ratings keyed by OSM element               (workflows/ratings.json,
 *                                                                  workflows/holidaycheck_manual.json)
 *   4. Validate against schema/resort.schema.json — any violation → exit 1
 *
 * Unknown values stay null: no invented tags or ratings.
 * Usage: node workflows/build_data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeCompositeScore } from '../src/scoring.js';
import { validate } from './lib/validate.mjs';
import { RULES, loadSnapshot, selectResorts } from './select_resorts.mjs';
import { sharesDistinctiveWord } from './lib/names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel, fallback) => {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
};

const schema = readJson('schema/resort.schema.json');
const curated = readJson('workflows/curated_tags.json', []);
const fetched = readJson('workflows/ratings.json', {});
const holidayCheck = readJson('workflows/holidaycheck_manual.json', {});
const OUT_PATH = path.join(ROOT, 'src/data/resorts_master.json');
const REPORT_PATH = path.join(ROOT, 'SELECTION.md');

const CURATED_MATCH_M = 150;
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos((27 * Math.PI) / 180));
const insideBounds = (pt, b, padDeg = 0.0005) =>
  b && pt.lat >= b.south - padDeg && pt.lat <= b.north + padDeg && pt.lng >= b.west - padDeg && pt.lng <= b.east + padDeg;


/**
 * Curated entry for a selected resort: the same OSM element, or — nearby
 * (inside its site or ≤ 150 m) AND sharing a distinctive name word. Location
 * alone is not enough: large sites contain their neighbours' points.
 */
function matchCurated(resort, used) {
  const candidates = curated
    .filter((c) => !used.has(c))
    .filter((c) => c.osm_ref === resort.osm_ref
      || ((insideBounds(c.geo, resort.bounds) || metres(c.geo, resort.center) <= CURATED_MATCH_M) && sharesDistinctiveWord(c.name, resort.name)))
    .sort((a, b) => (b.osm_ref === resort.osm_ref) - (a.osm_ref === resort.osm_ref) || metres(a.geo, resort.center) - metres(b.geo, resort.center));
  return candidates[0] ?? null;
}

const TAG_FIELDS = ['price_tier', 'food_concept', 'beach_type', 'guest_profile'];
function tagsConfidence(entry) {
  if (!entry) return 'untagged';
  const covered = new Set(entry.sources.map((s) => s.field)).size;
  if (covered === 0) return 'estimated';
  return covered === TAG_FIELDS.length ? 'sourced' : 'partly_sourced';
}

function buildRatings(osmRef) {
  const g = fetched[osmRef]?.google;
  const t = fetched[osmRef]?.ta;
  const h = holidayCheck[osmRef];
  const ratings = {
    google_rating: g?.rating ?? null, google_count: g?.count ?? null,
    hc_rating: h?.rating ?? null, hc_count: h?.count ?? null,
    ta_rating: t?.rating ?? null, ta_count: t?.count ?? null,
  };
  const present = [g, h, t].filter((p) => p?.rating != null);
  const dates = [g?.fetched_at, t?.fetched_at, h?.checked_at].filter(Boolean).sort();
  return {
    ...ratings,
    composite_score: computeCompositeScore(ratings),
    ratings_status: present.length === 0 ? 'pending' : present.length === 3 ? 'complete' : 'partial',
    ratings_updated: dates.length ? dates.at(-1).slice(0, 10) : null,
  };
}

// ------------------------------------------------------------------ build
const snapshot = loadSnapshot();
const { selected, steps, zoneCandidates } = selectResorts(snapshot);
const used = new Set();

// Two passes so an exact OSM match can never be claimed first by a similarly named neighbour.
const tagsFor = new Map();
for (const s of selected) {
  const exact = curated.find((c) => !used.has(c) && c.osm_ref === s.osm_ref);
  if (exact) { used.add(exact); tagsFor.set(s.osm_ref, exact); }
}
for (const s of selected) {
  if (tagsFor.has(s.osm_ref)) continue;
  const near = matchCurated(s, used);
  if (near) { used.add(near); tagsFor.set(s.osm_ref, near); }
}
const matches = selected.filter((s) => tagsFor.has(s.osm_ref)).map((s) => {
  const t = tagsFor.get(s.osm_ref);
  return { curated: t.name, selected: s.name, how: t.osm_ref === s.osm_ref ? 'same OSM element' : 'nearby + name' };
});

const resorts = selected.map((s, i) => {
  const tags = tagsFor.get(s.osm_ref) ?? null;
  return {
    id: `hrg-${String(i + 1).padStart(3, '0')}`,
    name: s.name,
    zone: s.zone,
    osm_ref: s.osm_ref,
    geo: { lat: s.center.lat, lng: s.center.lng },
    stars: s.stars,
    selection: {
      coast_distance_m: Math.round(s.coastDistanceM),
      footprint_ha: s.footprintHa == null ? null : Math.round(s.footprintHa * 10) / 10,
      zone_rank: s.zoneRank,
      zone_candidates: zoneCandidates[s.zone],
      overall_rank: s.overallRank,
      selected_by: s.selectedBy,
    },
    ...buildRatings(s.osm_ref),
    price_tier: tags?.price_tier ?? null,
    food_concept: tags?.food_concept ?? null,
    decision_tags: tags?.decision_tags ?? { beach_type: null, guest_profile: [] },
    tags_confidence: tagsConfidence(tags),
    sources: tags?.sources ?? [],
  };
});

const violations = resorts.flatMap((r) => validate(r, schema).map((e) => `${r.id} ${e}`));
if (new Set(resorts.map((r) => r.osm_ref)).size !== resorts.length) violations.push('duplicate osm_ref');
if (violations.length) {
  console.error(`✗ ${violations.length} schema violation(s):\n  ${violations.join('\n  ')}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, `${JSON.stringify(resorts, null, 2)}\n`);

// ------------------------------------------------------------ SELECTION.md
const unusedCurated = curated.filter((c) => !used.has(c)).map((c) => c.name);
const byZone = Object.groupBy(resorts, (r) => r.zone);
const report = `# Resort selection

_Generated by \`npm run data\` from the OpenStreetMap snapshot of ${snapshot.meta.fetched_at} (${snapshot.meta.source}). Do not edit by hand._

Every resort in the app passes the same rules. Nothing is hand-picked.
Rules live in \`workflows/select_resorts.mjs\` (\`RULES\`).

## Rules and how many entries remain after each

| Step | Rule | Remaining | Removed |
|---|---|---:|---:|
${steps.map((s, i) => `| ${i} | ${s.rule} | ${s.remaining} | ${s.removed.length} |`).join('\n')}

R7 keeps each zone's ${RULES.minPerZone} largest resorts (all, if fewer qualify) so every area is represented,
then fills the remaining places up to ${RULES.total} with the largest sites overall.
Ranking uses the size of the resort's site from its OSM outline (bounding box) as a stand-in
for resort size until review counts are available. Point-only entries without an outline rank
after outlined ones, by star rating.

## Selected resorts (${resorts.length})

${Object.entries(byZone).map(([zone, list]) => `### ${zone} — ${list.length} of ${zoneCandidates[zone]} candidates

| # in zone | # overall | Resort | Site | To coast | Stars | Selected by | Tags |
|---:|---:|---|---:|---:|---:|---|---|
${[...list].sort((a, b) => a.selection.zone_rank - b.selection.zone_rank).map((r) => `| ${r.selection.zone_rank} | ${r.selection.overall_rank} | [${r.name}](https://www.openstreetmap.org/${r.osm_ref}) | ${r.selection.footprint_ha ?? '–'} ha | ${r.selection.coast_distance_m} m | ${r.stars ?? '–'} | ${r.selection.selected_by === 'area_minimum' ? 'area minimum' : 'size overall'} | ${r.tags_confidence} |`).join('\n')}`).join('\n\n')}

## Curated tags applied (${matches.length})

| Curated entry | Applied to | Match |
|---|---|---|
${matches.map((m) => `| ${m.curated} | ${m.selected} | ${m.how} |`).join('\n')}

## Curated tags not used (${unusedCurated.length})

These resorts have curated tags in \`workflows/curated_tags.json\` but did not pass the rules
(or are not tagged as a hotel in OSM). Their tags are kept for when the rules change.

${unusedCurated.map((n) => `- ${n}`).join('\n')}

Data © OpenStreetMap contributors, ODbL.
`;
fs.writeFileSync(REPORT_PATH, report);

const countBy = (fn) => resorts.reduce((acc, r) => ((acc[fn(r)] = (acc[fn(r)] ?? 0) + 1), acc), {});
console.log(`✓ ${resorts.length} resorts → ${path.relative(ROOT, OUT_PATH)} (schema-valid) · rules: top ${RULES.total}, ≥${RULES.minPerZone}/zone`);
console.log('  zones  :', countBy((r) => r.zone));
console.log('  tags   :', countBy((r) => r.tags_confidence));
console.log('  ratings:', countBy((r) => r.ratings_status));
console.log(`  report : SELECTION.md (${unusedCurated.length} curated entries unused)`);
