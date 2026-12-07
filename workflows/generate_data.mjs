#!/usr/bin/env node
/**
 * Deterministic mock-data generator for Hurghada resorts.
 *
 * - Seeded PRNG (mulberry32) → identical output on every run (stable tests & diffs).
 * - Composite score = Bayesian-shrunk, review-volume-weighted blend of the three
 *   platforms, each normalised to 0..1 on its own scale.
 * - Every record is validated against schema/resort.schema.json before writing;
 *   any violation aborts with exit code 1.
 *
 * Usage: node workflows/generate_data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA_PATH = path.join(ROOT, 'schema/resort.schema.json');
const OUT_PATH = path.join(ROOT, 'src/data/resorts_master.json');

const SEED = 0x48524744; // "HRGD"
const RESORT_COUNT = 50;

// ---------------------------------------------------------------- PRNG utils
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const randRange = (min, max) => min + rand() * (max - min);
const randInt = (min, max) => Math.floor(randRange(min, max + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const round = (value, decimals) => Number(value.toFixed(decimals));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ---------------------------------------------------------- domain constants
const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
const props = schema.properties;

// Approximate coastal centroids (WGS84) per zone; jittered per resort.
const ZONE_GEO = {
  'El Gouna':          { lat: 27.3950, lng: 33.6780, beaches: ['lagoon', 'sandy', 'mixed'] },
  'Hurghada North':    { lat: 27.2700, lng: 33.7950, beaches: ['sandy', 'pontoon', 'mixed'] },
  'Hurghada Downtown': { lat: 27.2150, lng: 33.8400, beaches: ['pontoon', 'sandy'] },
  'Sahl Hasheesh':     { lat: 27.0400, lng: 33.8900, beaches: ['house_reef', 'sandy', 'pontoon'] },
  'Makadi Bay':        { lat: 26.9900, lng: 33.9000, beaches: ['house_reef', 'sandy', 'mixed'] },
  'Soma Bay':          { lat: 26.8500, lng: 33.9900, beaches: ['sandy', 'lagoon', 'house_reef'] },
  'Safaga':            { lat: 26.7500, lng: 33.9400, beaches: ['house_reef', 'sandy'] },
};

const NAME_PREFIX = ['Coral', 'Azure', 'Sunrise', 'Desert', 'Lotus', 'Marina', 'Pharaoh', 'Oasis',
  'Red Sea', 'Palm', 'Golden', 'Turquoise', 'Dune', 'Nubian', 'Mirage', 'Sapphire', 'Amber', 'Reef'];
const NAME_SUFFIX = ['Beach Resort', 'Bay Resort', 'Palace', 'Grand Resort', 'Lagoon Hotel',
  'Garden Resort', 'Club', 'Resort & Spa', 'Aqua Park', 'Sands'];

// Price tier ↔ food concept affinity keeps the mock data plausible.
const FOOD_BY_TIER = {
  1: ['All Inclusive', 'Half Board', 'Bed & Breakfast'],
  2: ['All Inclusive', 'All Inclusive', 'Half Board', 'Full Board'],
  3: ['All Inclusive', 'Ultra All Inclusive', 'Half Board'],
  4: ['Ultra All Inclusive', 'Half Board', 'Bed & Breakfast'],
};

// ------------------------------------------------------------ composite score
const PRIOR_MEAN = 0.72;   // platform-agnostic expected quality (0..1)
const PRIOR_WEIGHT = 250;  // pseudo-reviews pulling small samples toward the prior

/** Bayesian shrinkage of a 0..1 rating with n reviews. */
const shrink = (normalised, count) =>
  (count * normalised + PRIOR_WEIGHT * PRIOR_MEAN) / (count + PRIOR_WEIGHT);

/** Weighted by log review volume so one huge platform can't fully dominate. */
function computeCompositeScore(resort) {
  const sources = [
    { norm: (resort.google_rating - 1) / 4, count: resort.google_count },
    { norm: (resort.hc_rating - 1) / 5,     count: resort.hc_count },
    { norm: (resort.ta_rating - 1) / 4,     count: resort.ta_count },
  ];
  let weightedSum = 0;
  let weightTotal = 0;
  for (const { norm, count } of sources) {
    const weight = Math.log10(count + 10);
    weightedSum += shrink(norm, count) * weight;
    weightTotal += weight;
  }
  return round(clamp((weightedSum / weightTotal) * 100, 0, 100), 1);
}

// --------------------------------------------------------------- generation
function buildGuestProfile(beachType, priceTier) {
  const profile = new Set();
  if (beachType === 'house_reef') profile.add('divers');
  if (beachType === 'lagoon' && rand() < 0.6) profile.add('kitesurfers');
  if (priceTier <= 2 && rand() < 0.7) profile.add('budget');
  if (priceTier >= 3 && rand() < 0.35) profile.add('adults_only');
  if (!profile.has('adults_only')) profile.add(rand() < 0.65 ? 'family' : 'couples');
  if (rand() < 0.4) profile.add('couples');
  return [...profile];
}

function generateResort(index, usedNames) {
  const zone = pick(props.zone.enum);
  const geo = ZONE_GEO[zone];

  let name;
  do name = `${pick(NAME_PREFIX)} ${pick(NAME_SUFFIX)}`; while (usedNames.has(name));
  usedNames.add(name);

  // Latent quality drives all three platforms so they correlate realistically.
  const quality = clamp(randRange(0.45, 0.98) + (rand() - 0.5) * 0.1, 0, 1);
  const priceTier = clamp(Math.round(quality * 3.6 + randRange(-0.6, 0.6)), 1, 4);
  const beachType = pick(geo.beaches);
  const noise = () => (rand() - 0.5) * 0.12;

  const resort = {
    id: `hrg-${String(index + 1).padStart(3, '0')}`,
    name,
    zone,
    geo: {
      lat: round(geo.lat + randRange(-0.015, 0.015), 5),
      lng: round(geo.lng + randRange(-0.008, 0.008), 5),
    },
    google_rating: round(clamp(1 + 4 * (quality + noise()), 1, 5), 1),
    google_count: randInt(300, 14000),
    hc_rating: round(clamp(1 + 5 * (quality + noise()), 1, 6), 1),
    hc_count: randInt(20, 3500),
    ta_rating: round(clamp(1 + 4 * (quality + noise()) * 2, 2, 10) / 2, 1), // TA uses .5 steps
    ta_count: randInt(50, 9000),
    composite_score: 0,
    price_tier: priceTier,
    food_concept: pick(FOOD_BY_TIER[priceTier]),
    decision_tags: {
      beach_type: beachType,
      guest_profile: buildGuestProfile(beachType, priceTier),
    },
  };
  resort.ta_rating = clamp(Math.round(resort.ta_rating * 2) / 2, 1, 5);
  resort.composite_score = computeCompositeScore(resort);
  return resort;
}

// ------------------------------------------------- minimal schema validator
// Covers the keywords used in resort.schema.json (no external deps).
function validate(value, node, pointer = '') {
  const errors = [];
  const fail = (msg) => errors.push(`${pointer || '/'}: ${msg}`);
  const typeOk = {
    object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
    array: Array.isArray,
    string: (v) => typeof v === 'string',
    number: (v) => typeof v === 'number' && Number.isFinite(v),
    integer: Number.isInteger,
  };
  if (node.type && !typeOk[node.type](value)) return [`${pointer}: expected ${node.type}`];
  if (node.enum && !node.enum.includes(value)) fail(`"${value}" not in enum`);
  if (node.minimum !== undefined && value < node.minimum) fail(`${value} < ${node.minimum}`);
  if (node.maximum !== undefined && value > node.maximum) fail(`${value} > ${node.maximum}`);
  if (node.minLength !== undefined && value.length < node.minLength) fail('too short');
  if (node.pattern && !new RegExp(node.pattern).test(value)) fail(`"${value}" !~ ${node.pattern}`);
  if (node.type === 'array') {
    if (node.minItems !== undefined && value.length < node.minItems) fail('too few items');
    if (node.uniqueItems && new Set(value).size !== value.length) fail('duplicate items');
    value.forEach((item, i) => errors.push(...validate(item, node.items, `${pointer}/${i}`)));
  }
  if (node.type === 'object') {
    for (const key of node.required ?? []) if (!(key in value)) fail(`missing "${key}"`);
    for (const [key, child] of Object.entries(value)) {
      if (node.properties?.[key]) errors.push(...validate(child, node.properties[key], `${pointer}/${key}`));
      else if (node.additionalProperties === false) fail(`unexpected "${key}"`);
    }
  }
  return errors;
}

// --------------------------------------------------------------------- main
const usedNames = new Set();
const resorts = Array.from({ length: RESORT_COUNT }, (_, i) => generateResort(i, usedNames));

const violations = resorts.flatMap((r) => validate(r, schema).map((e) => `${r.id} ${e}`));
if (violations.length) {
  console.error(`✗ ${violations.length} schema violation(s):\n  ${violations.join('\n  ')}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, `${JSON.stringify(resorts, null, 2)}\n`);

const scores = resorts.map((r) => r.composite_score);
const countBy = (fn) => resorts.reduce((acc, r) => ((acc[fn(r)] = (acc[fn(r)] ?? 0) + 1), acc), {});
console.log(`✓ ${resorts.length} resorts → ${path.relative(ROOT, OUT_PATH)} (schema-valid, seed 0x${SEED.toString(16)})`);
console.log(`  composite: min ${Math.min(...scores)} · max ${Math.max(...scores)} · mean ${round(scores.reduce((a, b) => a + b) / scores.length, 1)}`);
console.log('  zones:', countBy((r) => r.zone));
console.log('  tiers:', countBy((r) => r.price_tier));
console.log('  beach:', countBy((r) => r.decision_tags.beach_type));
