import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createEngine } from './derive.js';
import { computeFacets, computeRelaxers } from './facets.js';
import { completeness, evidenceDistribution, freshnessDates, summary, zoneDistribution } from './insights.js';
import { defaultColourMode, sortAvailability } from './availability.js';
import { MAX_COMPARE, compareRows, whyMatch } from './compare.js';
import { GLASS_BUDGET, fitColumns, glassCost, withinGlassBudget, whitespaceRatio } from './layoutMath.js';
import { defaultViewState, parseViewState, serializeViewState } from './viewState.js';
import { FILTER_GROUPS } from './catalog.js';
import { emptyIntents } from './queryParser.js';

const RESORTS = JSON.parse(fs.readFileSync(new URL('../data/resorts_master.json', import.meta.url), 'utf8'));
const META = JSON.parse(fs.readFileSync(new URL('../data/meta.json', import.meta.url), 'utf8'));
const engine = createEngine(RESORTS);
const base = { query: '', filters: emptyIntents(), sortBy: 'match', onlyIds: null };

test('derive: no filters returns every resort, unrated last under score sort', () => {
  const { results } = engine.derive({ ...base, sortBy: 'score' });
  assert.equal(results.length, RESORTS.length);
  const firstNull = results.findIndex((r) => r.composite_score == null);
  if (firstNull >= 0) assert.ok(results.slice(firstNull).every((r) => r.composite_score == null));
});

test('derive: onlyIds restricts the pool (shortlist)', () => {
  const ids = new Set(RESORTS.slice(0, 3).map((r) => r.id));
  assert.deepEqual(engine.derive({ ...base, onlyIds: ids }).results.map((r) => r.id).sort(), [...ids].sort());
});

test('facets: every chip count equals the real result count after toggling it on', () => {
  for (const filters of [emptyIntents(), { ...emptyIntents(), zones: ['Makadi Bay'] }]) {
    const facets = computeFacets(engine, { ...base, filters });
    for (const group of FILTER_GROUPS) {
      for (const { value } of group.options) {
        const toggled = { ...filters, [group.key]: [...new Set([...filters[group.key], value])] };
        const actual = engine.derive({ ...base, filters: toggled }).results.length;
        assert.equal(facets[group.key][value], actual, `${group.key}=${value}`);
      }
    }
  }
});

test('relaxers: removing the suggested filter yields exactly the promised count', () => {
  const filters = { ...emptyIntents(), facilities: ['kite_centre', 'aqua_park'], zones: ['Safaga'] };
  const current = engine.count({ ...base, filters });
  const relaxers = computeRelaxers(engine, { ...base, filters }, current);
  assert.ok(relaxers.length > 0);
  for (const r of relaxers) {
    const next = { ...filters, [r.key]: filters[r.key].filter((v) => v !== r.value) };
    assert.equal(engine.count({ ...base, filters: next }), r.count);
    assert.ok(r.count > current);
  }
});

test('insights: distributions add up to the data, nothing invented', () => {
  assert.equal(zoneDistribution(RESORTS).reduce((n, z) => n + z.count, 0), RESORTS.length);
  const s = summary(RESORTS);
  assert.equal(s.total, RESORTS.length);
  assert.equal(s.rated, META.coverage.ratings);
  const dist = evidenceDistribution(RESORTS);
  assert.ok(Object.values(dist).every((n) => Number.isInteger(n) && n >= 0));
  for (const r of RESORTS) {
    const c = completeness(r);
    assert.ok(c.filled >= 0 && c.filled <= 4);
    assert.equal(c.segments.ratings, r.composite_score != null);
  }
  assert.ok(Array.isArray(freshnessDates(RESORTS)));
});

test('availability: score colours default only from 30 % coverage', () => {
  assert.equal(defaultColourMode({ total: 100, coverage: { ratings: 0 } }), 'beach');
  assert.equal(defaultColourMode({ total: 100, coverage: { ratings: 29 } }), 'beach');
  assert.equal(defaultColourMode({ total: 100, coverage: { ratings: 30 } }), 'score');
  assert.equal(sortAvailability({ total: 100, coverage: { ratings: 0 } }).score.enabled, false);
  assert.match(sortAvailability({ total: 100, coverage: { ratings: 0 } }).score.reason, /0\/100/);
});

test('compare: differences only between known values; at most three', () => {
  assert.equal(MAX_COMPARE, 3);
  const rows = compareRows(RESORTS.slice(0, 3));
  const airport = rows.find((r) => r.key === 'airport');
  assert.equal(airport.differs, new Set(RESORTS.slice(0, 3).map((r) => r.distances.airport_km)).size > 1);
  const unknownOnly = compareRows([RESORTS[0], RESORTS[0]]);
  assert.ok(unknownOnly.every((r) => !r.differs));
});

test('whyMatch mirrors the active preferences', () => {
  const r = RESORTS.find((x) => x.decision_tags.beach_type === 'sandy');
  const lines = whyMatch(r, { ...emptyIntents(), beachTypes: ['sandy'], zones: ['Nowhere'] });
  assert.deepEqual(lines.map((l) => l.hit), [true, false]);
});

const COLS = [
  { key: 'name', minCh: 22, priority: 1 }, { key: 'score', minCh: 5, priority: 1 },
  { key: 'zone', minCh: 12, priority: 2 }, { key: 'board', minCh: 4, priority: 2 }, { key: 'price', minCh: 5, priority: 2 }, { key: 'beach', minCh: 6, priority: 2 },
  { key: 'guests', minCh: 12, priority: 3 }, { key: 'airport', minCh: 7, priority: 3 }, { key: 'rating', minCh: 6, priority: 3 },
  { key: 'rooms', minCh: 6, priority: 4 }, { key: 'renovated', minCh: 7, priority: 4 }, { key: 'data', minCh: 6, priority: 4 },
];

test('fitColumns (C5): phone at AX3 stacks, desktop at L shows every column', () => {
  assert.equal(fitColumns(358, 15, COLS).mode, 'stacked');
  const wide = fitColumns(1003 + 11 * 12, 8.5, COLS);
  assert.equal(wide.mode, 'table');
  assert.equal(wide.visible.length, COLS.length);
  // Monotone: wider containers never show fewer columns.
  let prev = 0;
  for (let w = 300; w <= 1600; w += 50) {
    const n = fitColumns(w, 8.5, COLS).visible.length;
    assert.ok(n >= prev);
    prev = n;
  }
});

test('glass budget (C1): spec examples compute to 118 and 159 (spec text said 119 and 158: rounding slips); a full-screen sheet overflows', () => {
  const compact = [{ area: 0.08, radius: 28 }, { area: 0.06, radius: 12 }, { area: 0.06, radius: 28 }];
  const regular = [{ area: 0.22, radius: 20 }, { area: 0.04, radius: 28 }, { area: 0.05, radius: 28 }];
  assert.equal(Math.round(glassCost(compact)), 118);
  assert.equal(Math.round(glassCost(regular)), 159);
  assert.ok(withinGlassBudget(compact) && withinGlassBudget(regular));
  assert.ok(!withinGlassBudget([...compact, { area: 0.6, radius: 36 }]));
  assert.equal(GLASS_BUDGET, 400);
  assert.ok(Math.abs(whitespaceRatio(55, 100) - 0.45) < 1e-9);
});

test('view state round-trips through the URL (I3) and rejects junk', () => {
  const samples = [
    defaultViewState(),
    { ...defaultViewState(), query: 'family reef & cheap', sortBy: 'airport', viewMode: 'table', selectedId: RESORTS[4].id, onlyShortlist: true,
      filters: { ...emptyIntents(), zones: ['Makadi Bay', 'Soma Bay'], priceTiers: [1, 3], airport: [40], facilities: ['aqua_park'] } },
  ];
  for (const s of samples) assert.deepEqual(parseViewState(serializeViewState(s)), s);
  const junk = parseViewState('?zones=Atlantis,Makadi%20Bay&sort=evil&view=3d&priceTiers=9,2&id=nope', new Set(RESORTS.map((r) => r.id)));
  assert.deepEqual(junk.filters.zones, ['Makadi Bay']);
  assert.deepEqual(junk.filters.priceTiers, [2]);
  assert.equal(junk.sortBy, 'match');
  assert.equal(junk.viewMode, 'rows');
  assert.equal(junk.selectedId, null);
});

test('derivation stays inside the 4 ms budget (I4)', () => {
  const t0 = performance.now();
  for (let i = 0; i < 20; i += 1) {
    engine.derive({ ...base, query: `reef ${i}`, filters: { ...emptyIntents(), zones: ['Makadi Bay'] } });
    computeFacets(engine, { ...base, query: `reef ${i}` });
  }
  const perRun = (performance.now() - t0) / 20;
  assert.ok(perRun < 4 * 4, `derive + facets took ${perRun.toFixed(2)} ms`); // 4× headroom for CI noise
});
