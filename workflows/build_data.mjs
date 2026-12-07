#!/usr/bin/env node
/**
 * Build src/data/resorts_master.json from curated inputs:
 *   workflows/resorts_seed.json        real resorts: OSM location + curated tags + sources
 *   workflows/ratings.json             platform ratings written by fetch_ratings.mjs (may be {})
 *   workflows/holidaycheck_manual.json HolidayCheck values entered by hand (no public API)
 *
 * Zone is derived from latitude, never hand-assigned. Ratings stay null until
 * fetched: real hotel names are never paired with invented numbers.
 * Output is validated against schema/resort.schema.json; any violation → exit 1.
 *
 * Usage: node workflows/build_data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeCompositeScore } from '../src/scoring.js';
import { validate } from './lib/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel, fallback) => {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
};

const schema = readJson('schema/resort.schema.json');
const seed = readJson('workflows/resorts_seed.json');
const fetched = readJson('workflows/ratings.json', {});
const holidayCheck = readJson('workflows/holidaycheck_manual.json', {});
const OUT_PATH = path.join(ROOT, 'src/data/resorts_master.json');

/** Latitude bands (north → south) along the Red Sea coast. */
const ZONE_BANDS = [
  { minLat: 27.33, zone: 'El Gouna' },
  { minLat: 27.235, zone: 'Hurghada North' },
  { minLat: 27.17, zone: 'Hurghada Downtown' },
  { minLat: 27.08, zone: 'Hurghada South' },
  { minLat: 27.005, zone: 'Sahl Hasheesh' },
  { minLat: 26.95, zone: 'Makadi Bay' },
  { minLat: 26.82, zone: 'Soma Bay' },
  { minLat: -90, zone: 'Safaga' },
];
const zoneFor = ({ lat }) => ZONE_BANDS.find((b) => lat >= b.minLat).zone;

const TAG_FIELDS = ['price_tier', 'food_concept', 'beach_type', 'guest_profile'];
function tagsConfidence(sources) {
  const covered = new Set(sources.map((s) => s.field)).size;
  if (covered === 0) return 'estimated';
  return covered === TAG_FIELDS.length ? 'sourced' : 'partly_sourced';
}

function buildRatings(id) {
  const g = fetched[id]?.google;
  const t = fetched[id]?.ta;
  const h = holidayCheck[id];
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

const resorts = seed.map((entry) => ({
  id: entry.id,
  name: entry.name,
  zone: zoneFor(entry.geo),
  osm_ref: entry.osm_ref,
  geo: entry.geo,
  ...buildRatings(entry.id),
  price_tier: entry.price_tier,
  food_concept: entry.food_concept,
  decision_tags: entry.decision_tags,
  tags_confidence: tagsConfidence(entry.sources),
  sources: entry.sources,
}));

const ids = new Set();
const violations = resorts.flatMap((r) => {
  const errs = validate(r, schema).map((e) => `${r.id} ${e}`);
  if (ids.has(r.id)) errs.push(`${r.id} duplicate id`);
  ids.add(r.id);
  return errs;
});
if (violations.length) {
  console.error(`✗ ${violations.length} schema violation(s):\n  ${violations.join('\n  ')}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, `${JSON.stringify(resorts, null, 2)}\n`);

const countBy = (fn) => resorts.reduce((acc, r) => ((acc[fn(r)] = (acc[fn(r)] ?? 0) + 1), acc), {});
console.log(`✓ ${resorts.length} resorts → ${path.relative(ROOT, OUT_PATH)} (schema-valid)`);
console.log('  zones  :', countBy((r) => r.zone));
console.log('  ratings:', countBy((r) => r.ratings_status));
console.log('  tags   :', countBy((r) => r.tags_confidence));
