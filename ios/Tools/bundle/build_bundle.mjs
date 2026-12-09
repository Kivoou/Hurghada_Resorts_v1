#!/usr/bin/env node
/**
 * iOS data bundle generator (ios/docs/PLAN.md §6, ADR-0015).
 *
 * Reads the web dataset and imports the web domain READ-ONLY, then writes one deterministic JSON bundle:
 *   raw      — every master record verbatim (the Swift model mirrors schema/resort.schema.json)
 *   derived  — query-independent insights computed by the web's own functions (no Swift re-implementation)
 *   rules    — rule tables as data (lexicon, stopwords, prior, thresholds, filter groups, labels, Fuse options)
 *
 * Usage: node ios/Tools/bundle/build_bundle.mjs [--out <file>] [--check]
 * Output is byte-identical for identical inputs (no timestamps, sorted keys where order is not meaningful).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PLATFORM_SCALES, PRIOR_MEAN, PRIOR_WEIGHT, scoreTone } from '../../../src/scoring.js';
import { GOOGLE_MAX_AGE_DAYS, applyFreshness } from '../../../src/lib/freshness.js';
import { LEXICON, STOPWORDS } from '../../../src/domain/queryParser.js';
import {
  AI_STATUS, BEACH_LABELS, BOARD_MONOGRAM, DINING_LABELS, FACILITY_LABELS, FILTER_GROUPS, FOOD_CONCEPTS,
  FUSE_OPTIONS, GUEST_LABELS, LEVELS, PRICE_TIERS, PRICE_WORDS, RENOVATED_FROM, SEA_ENTRY, SORT_OPTIONS, ZONES,
} from '../../../src/domain/catalog.js';
import {
  AVERAGE_DELTA, CATEGORIES, FEATURES, POLARISING_PCT, THIN_REVIEWS, TRAVELLER_LEAD, TRAVELLERS,
  agePolicy, categoryAverages, categoryMatrix, featureStates, guestHighlights, platformRows, reviewSpread,
  strengths, travellerSummary,
} from '../../../src/domain/ratingsInsight.js';
import { FACILITY_KEYS, METRICS, createStats, diningSummary, facilityStates, prosCons } from '../../../src/domain/profile.js';
import { COMPARE_FIELDS, MAX_COMPARE } from '../../../src/domain/compare.js';
import { completeness, evidenceDistribution, zoneDistribution } from '../../../src/domain/insights.js';
import { AIRPORT } from '../../../workflows/lib/research.mjs';

export const BUNDLE_FORMAT = 1;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_OUT = path.join(ROOT, 'ios/App/Resources/Data/ResortBundle.json');
const WIDGET_OUT = path.join(ROOT, 'ios/Widgets/Resources/WidgetData.json');
const DOMAIN_FILES = [
  'src/scoring.js', 'src/lib/freshness.js', 'src/domain/queryParser.js', 'src/domain/catalog.js',
  'src/domain/ratingsInsight.js', 'src/domain/profile.js', 'src/domain/compare.js', 'src/domain/insights.js',
  'src/domain/derive.js', 'src/domain/facets.js', 'src/domain/viewState.js',
];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel));

/** Score bands found by scanning every representable score (scores are rounded to one decimal). */
function scoreBands() {
  const bands = [];
  let last = null;
  for (let i = 1000; i >= 0; i -= 1) {
    const s = i / 10;
    const { label, tone } = scoreTone(s);
    if (label !== last) { bands.push({ min: s, label, tone }); last = label; }
    else bands[bands.length - 1].min = s;
  }
  return { bands, unrated: scoreTone(null) };
}

/** Lexicon entries in the exact matching order of the web parser (longest phrase first, stable). */
function lexiconEntries() {
  return LEXICON.flatMap(([phrases, key, value]) => phrases.map((phrase) => ({ phrase, key, values: [value].flat() })))
    .sort((a, b) => b.phrase.length - a.phrase.length);
}

function rules() {
  const { bands, unrated } = scoreBands();
  return {
    scoring: {
      priorMean: PRIOR_MEAN,
      priorWeight: PRIOR_WEIGHT,
      scales: Object.fromEntries(Object.entries(PLATFORM_SCALES).map(([k, v]) => [k, { min: v.min, max: v.max, label: v.label }])),
    },
    scoreBands: bands,
    unratedBand: unrated,
    thresholds: {
      thinReviews: THIN_REVIEWS, polarisingPct: POLARISING_PCT, travellerLead: TRAVELLER_LEAD,
      averageDelta: AVERAGE_DELTA, renovatedFrom: RENOVATED_FROM, googleMaxAgeDays: GOOGLE_MAX_AGE_DAYS,
      maxCompare: MAX_COMPARE,
    },
    lexicon: lexiconEntries(),
    stopwords: [...STOPWORDS],
    filterGroups: FILTER_GROUPS.map((g) => ({
      key: g.key, title: g.title, needs: g.needs ?? null, unit: g.unit ?? null,
      options: g.options.map((o) => ({ value: String(o.value), label: o.label })),
    })),
    sortOptions: Object.entries(SORT_OPTIONS).map(([key, label]) => ({ key, label })),
    fuse: {
      keys: FUSE_OPTIONS.keys.map((k) => ({ name: k.name, weight: k.weight })),
      threshold: FUSE_OPTIONS.threshold, ignoreLocation: FUSE_OPTIONS.ignoreLocation,
    },
    airport: { name: AIRPORT.name, lat: AIRPORT.lat, lng: AIRPORT.lng },
    labels: {
      zones: ZONES, foodConcepts: FOOD_CONCEPTS, boardMonogram: BOARD_MONOGRAM, priceTiers: PRICE_TIERS,
      priceWords: PRICE_WORDS, beach: BEACH_LABELS, guests: GUEST_LABELS, facilities: FACILITY_LABELS,
      seaEntry: SEA_ENTRY, mealPlanInclusion: AI_STATUS, dining: DINING_LABELS,
      evidence: Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, { label: v.label, hint: v.hint }])),
      categories: CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
      travellers: TRAVELLERS.map(([key, label]) => ({ key, label })),
      features: FEATURES.map((f) => ({ key: f.key, label: f.label })),
      facilityKeys: FACILITY_KEYS,
      metrics: Object.fromEntries(Object.entries(METRICS).map(([k, m]) => [k, { label: m.label, unit: m.unit, better: m.better }])),
      compareFields: COMPARE_FIELDS.map((f) => ({ key: f.key, label: f.label })),
    },
  };
}

/** Query-independent insights for one resort, straight from the web domain functions. */
function derived(resort, resorts, averages, stats) {
  const positions = Object.fromEntries(Object.keys(METRICS).map((k) => [k, stats.position(resort, k)]));
  return {
    platformRows: platformRows(resort, resorts),
    categoryMatrix: categoryMatrix(resort, averages),
    strengths: strengths(resort),
    travellers: travellerSummary(resort),
    reviewSpread: reviewSpread(resort),
    guestHighlights: guestHighlights(resort),
    features: featureStates(resort),
    agePolicy: agePolicy(resort),
    facilities: facilityStates(resort).map(({ key, state, lvl }) => ({ key, state, lvl })),
    dining: diningSummary(resort),
    prosCons: (({ researched, pros, cons, period }) => ({ researched, pros, cons, period }))(prosCons(resort)),
    completeness: completeness(resort),
    positions,
    compare: COMPARE_FIELDS.map((f) => {
      const c = f.get(resort);
      return { key: f.key, v: c.v == null ? null : String(c.v), lvl: c.lvl ?? null, empty: c.empty ?? null };
    }),
  };
}

const median = (values) => {
  const v = values.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round(((v[m - 1] + v[m]) / 2) * 10) / 10;
};
const round3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
function pearson(pairs) {
  if (pairs.length < 3) return null;
  const n = pairs.length;
  const mx = pairs.reduce((a, [x]) => a + x, 0) / n;
  const my = pairs.reduce((a, [, y]) => a + y, 0) / n;
  let sxy = 0; let sxx = 0; let syy = 0;
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
const norm = (r, key) => {
  const v = r[`${key}_rating`];
  if (v == null || (r.match_unverified ?? []).includes(key)) return null;
  const { min, max } = PLATFORM_SCALES[key];
  return (v - min) / (max - min);
};

/** Insights statistics over the full dataset (plan S-09); every number is counted, nothing estimated. */
function insightStats(resorts) {
  const { bands, unrated } = scoreBands();
  const bandOf = (s) => (s == null ? unrated.label : bands.find((b) => s >= b.min).label);
  const pairs = [['ta', 'hc'], ['ta', 'google'], ['hc', 'google']];
  const facts = ['board', 'rooms', 'dining', 'year_built', 'renovation', 'kids_club', 'aqua_park', 'spa', 'gym', 'dive_centre', 'kite_centre', 'min_age'];
  const reviews = (r) => (r.google_count ?? 0) + (r.hc_count ?? 0) + (r.ta_count ?? 0);
  return {
    zones: zoneDistribution(resorts).map(({ zone, count }) => {
      const scores = resorts.filter((r) => r.zone === zone).map((r) => r.composite_score);
      return { zone, count, rated: scores.filter((s) => s != null).length, median: median(scores) };
    }),
    bands: [...bands.map((b) => b.label), unrated.label].map((label) => ({ label, count: resorts.filter((r) => bandOf(r.composite_score) === label).length })),
    agreement: pairs.map(([a, b]) => {
      const pts = resorts.map((r) => ({ id: r.id, x: norm(r, a), y: norm(r, b) })).filter((p) => p.x != null && p.y != null);
      return { x: a, y: b, n: pts.length, r: round3(pearson(pts.map((p) => [p.x, p.y]))), points: pts.map((p) => ({ id: p.id, x: round3(p.x), y: round3(p.y) })) };
    }),
    evidence: evidenceDistribution(resorts),
    factCoverage: facts.map((key) => ({ key, known: resorts.filter((r) => r.research?.facts?.[key]?.v != null).length })),
    priceVsScore: PRICE_TIERS.map((tier) => {
      const s = resorts.filter((r) => r.price_tier === tier).map((r) => r.composite_score).filter((x) => x != null).sort((a, b) => a - b);
      return { tier, count: s.length, min: s[0] ?? null, median: median(s), max: s.at(-1) ?? null };
    }),
    volumeVsScore: resorts.filter((r) => r.composite_score != null).map((r) => ({ id: r.id, reviews: reviews(r), score: r.composite_score })),
    summary: {
      total: resorts.length,
      rated: resorts.filter((r) => r.composite_score != null).length,
      tagged: resorts.filter((r) => r.tags_confidence !== 'untagged').length,
      researched: resorts.filter((r) => r.research).length,
    },
  };
}

/** Top lists for the widgets, generated into the widget's own bundle (never stale after an update). */
export function widgetData(bundle) {
  const rated = bundle.resorts.map((e) => e.raw).filter((r) => r.composite_score != null)
    .sort((a, b) => b.composite_score - a.composite_score || a.id.localeCompare(b.id));
  const entry = (r) => ({ id: r.id, name: r.name, zone: r.zone, score: r.composite_score });
  return {
    dataVersion: bundle.dataVersion,
    overall: rated.slice(0, 10).map(entry),
    zones: ZONES.map((zone) => ({ zone, top: rated.filter((r) => r.zone === zone).slice(0, 5).map(entry) })),
  };
}

/** Replace undefined with null recursively so every key is present (the Swift decoder is strict). */
const normalise = (value) => JSON.parse(JSON.stringify(value, (_k, v) => (v === undefined ? null : v)));

export function buildBundle() {
  const masterBuf = read('src/data/resorts_master.json');
  const metaBuf = read('src/data/meta.json');
  const meta = JSON.parse(metaBuf);
  // Freshness is evaluated at the data version's date, never with the build machine's clock (plan §6.3).
  const asOf = String(meta.data_version).slice(0, 10);
  const resorts = JSON.parse(masterBuf).map((r) => applyFreshness(r, Date.parse(`${asOf}T00:00:00Z`)));

  // Q-D1: input checks.
  if (!Array.isArray(resorts) || resorts.length !== meta.total) throw new Error(`record count ${resorts.length} ≠ meta.total ${meta.total}`);
  const ids = new Set(resorts.map((r) => r.id));
  if (ids.size !== resorts.length) throw new Error('duplicate resort ids');

  const averages = categoryAverages(resorts);
  const stats = createStats(resorts);
  const domainHash = sha256(Buffer.concat(DOMAIN_FILES.map(read)));

  return normalise({
    format: BUNDLE_FORMAT,
    dataVersion: meta.data_version,
    asOf,
    generatedFrom: { master: sha256(masterBuf), meta: sha256(metaBuf), domain: domainHash },
    counts: {
      resorts: resorts.length,
      rated: resorts.filter((r) => r.composite_score != null).length,
      researched: resorts.filter((r) => r.research != null).length,
    },
    coverage: { total: meta.total, ...meta.coverage },
    rules: rules(),
    averages,
    stats: insightStats(resorts),
    resorts: resorts.map((r) => ({ raw: r, derived: derived(r, resorts, averages, stats) })),
  });
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const out = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : DEFAULT_OUT;
  const bundle = buildBundle();
  const text = `${JSON.stringify(bundle)}\n`;
  if (args.includes('--check')) {
    const again = `${JSON.stringify(buildBundle())}\n`;
    if (again !== text) throw new Error('bundle is not deterministic (Q-D3)');
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  if (outIdx < 0) {
    fs.mkdirSync(path.dirname(WIDGET_OUT), { recursive: true });
    fs.writeFileSync(WIDGET_OUT, `${JSON.stringify(widgetData(bundle))}\n`);
  }
  console.log(`bundle: format ${bundle.format} · data ${bundle.dataVersion} · ${bundle.counts.resorts} resorts · ${(text.length / 1024).toFixed(0)} kB · sha256 ${sha256(text).slice(0, 12)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
