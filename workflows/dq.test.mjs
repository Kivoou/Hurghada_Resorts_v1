// Tests for the data-quality gate (lib/dq.mjs), the data catalogue (lib/registry.mjs),
// the schema validator (lib/validate.mjs) and the evidence-grading rule (lib/research.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hardRuleViolations, unregisteredFiles, disagreementOutliers, thinRatings, platformAgreement } from './lib/dq.mjs';
import { DATA_FILES, SIDE_FILES } from './lib/registry.mjs';
import { validate } from './lib/validate.mjs';
import { validateRecord } from './lib/research.mjs';
import { computeCompositeScore } from '../src/scoring.js';

// ---- a minimal, valid two-resort world
const resort = (id, ref, extra = {}) => {
  const r = {
    id, osm_ref: ref, name: `Resort ${id}`, match_unverified: [],
    ta_rating: 4.5, ta_count: 1000, hc_rating: 5.5, hc_count: 800, google_rating: 4.6, google_count: 2000,
    google_fetched_at: '2026-12-08T00:00:00Z', hc_detail: { url: `https://hc.example/${id}` }, ...extra,
  };
  r.composite_score = computeCompositeScore(r);
  return r;
};
const world = () => {
  const master = [resort('hrg-001', 'way/1'), resort('hrg-002', 'way/2')];
  return {
    master,
    pinned: master.map(({ id, osm_ref }) => ({ id, osm_ref })),
    ratings: {
      'hrg-001': { ta: { location_id: '11', fetched_at: 'x' }, google: { place_id: 'g1' } },
      'hrg-002': { ta: { location_id: '22', fetched_at: 'x' }, google: { place_id: 'g2' } },
    },
    removed: [{ id: 'hrg-009', osm_ref: 'way/9' }],
    excluded: [],
    idKeyed: { 'ta_aliases.json': { 'hrg-001': {} }, 'match_review.json': { _doc: 'x' } },
    refKeyed: { research: { 'way/2': {} } },
  };
};
const rules = (d) => hardRuleViolations(d).map((v) => v.rule);

test('dq: a consistent world has no violations', () => {
  assert.deepEqual(hardRuleViolations(world()), []);
});

test('dq identity: duplicate id, unpinned resort, osm_ref drift are violations', () => {
  const d = world();
  d.master[1] = { ...d.master[1], id: 'hrg-001' };
  assert.ok(rules(d).includes('identity'));
  const e = world();
  e.pinned.pop();
  assert.ok(hardRuleViolations(e).some((v) => /not pinned/.test(v.msg)));
  const f = world();
  f.pinned[0].osm_ref = 'way/99';
  assert.ok(hardRuleViolations(f).some((v) => /osm_ref differs/.test(v.msg)));
});

test('dq referential: orphans in id- and ref-keyed files, resurrected removals', () => {
  const d = world();
  d.idKeyed['ta_aliases.json']['hrg-045'] = {};
  d.refKeyed.research['way/404'] = {};
  d.removed.push({ id: 'hrg-002', osm_ref: 'way/77' });
  const msgs = hardRuleViolations(d).map((v) => v.msg).join('\n');
  assert.match(msgs, /orphan key hrg-045/);
  assert.match(msgs, /orphan OSM ref way\/404/);
  assert.match(msgs, /removed resort hrg-002 is live again/);
});

test('dq uniqueness: one platform listing given to two resorts', () => {
  const d = world();
  d.ratings['hrg-002'].ta.location_id = '11';
  assert.ok(rules(d).includes('uniqueness'));
  const e = world();
  e.master[1].hc_detail.url = e.master[0].hc_detail.url;
  assert.ok(rules(e).includes('uniqueness'));
});

test('dq validity: out-of-scale rating, fractional count, rating without count', () => {
  for (const patch of [{ hc_rating: 6.4 }, { ta_count: 12.5 }, { google_count: null }, { ta_rating: 0.5 }]) {
    const d = world();
    Object.assign(d.master[0], patch);
    assert.ok(rules(d).includes('validity'), JSON.stringify(patch));
  }
});

test('dq lineage: ratings without fetch evidence', () => {
  const d = world();
  d.master[0].google_fetched_at = null;
  delete d.ratings['hrg-002'].ta.fetched_at;
  d.master[1].hc_detail = null;
  assert.equal(rules(d).filter((r) => r === 'lineage').length, 3);
});

test('dq reproducible: a hand-edited score is caught; unverified platforms are left out', () => {
  const d = world();
  d.master[0].composite_score += 1;
  assert.ok(rules(d).includes('reproducible'));
  const e = world();
  const r = e.master[0];
  r.match_unverified = ['ta'];
  r.composite_score = computeCompositeScore({ ...r, ta_rating: null, ta_count: null });
  assert.equal(rules(e).includes('reproducible'), false);
});

test('dq catalogue: unregistered files are reported; folders cover their files', () => {
  const reg = [{ path: 'workflows/a.json' }, { path: 'workflows/research/' }];
  assert.deepEqual(unregisteredFiles(['workflows/a.json', 'workflows/research/b.json', 'workflows/new.json'], reg), ['workflows/new.json']);
});

test('registry: every registered path exists and every removable id-keyed file is a side file', () => {
  for (const f of DATA_FILES) assert.ok(fs.existsSync(new URL(`../${f.path}`, import.meta.url)), f.path);
  const sidePaths = SIDE_FILES.map(([, p]) => p);
  for (const f of DATA_FILES.filter((x) => x.key === 'id' && x.removable && x.path !== 'workflows/ratings.json')) assert.ok(sidePaths.includes(f.path), f.path);
});

test('dq metrics: disagreement outlier, thin ratings, agreement needs ≥ 3 pairs', () => {
  const m = [resort('hrg-001', 'way/1', { ta_rating: 4.8, hc_rating: 2.0, hc_count: 500 }), resort('hrg-002', 'way/2', { hc_count: 5 })];
  assert.deepEqual(disagreementOutliers(m).map((o) => o.id), ['hrg-001']);
  assert.deepEqual(thinRatings(m), [{ id: 'hrg-002', platform: 'hc', count: 5 }]);
  assert.equal(platformAgreement(m)[0].pearson, null);
});

// ---- schema validator (the gate every output record must pass)
test('validate: types, null unions, enum, bounds, pattern, required, closed objects, arrays', () => {
  const schema = {
    type: 'object', additionalProperties: false, required: ['id', 'n'],
    properties: {
      id: { type: 'string', pattern: '^hrg-[0-9]{3}$' }, n: { type: ['integer', 'null'], minimum: 0, maximum: 5 },
      lvl: { enum: ['A', 'B', null] }, tags: { type: 'array', minItems: 1, uniqueItems: true, items: { type: 'string', minLength: 1 } },
    },
  };
  assert.deepEqual(validate({ id: 'hrg-001', n: null, lvl: null, tags: ['x'] }, schema), []);
  const errs = (v) => validate(v, schema).join(' ');
  assert.match(errs({ id: 'x-1', n: 1 }), /!~/);
  assert.match(errs({ id: 'hrg-001', n: 9 }), /> 5/);
  assert.match(errs({ id: 'hrg-001', n: 1.5 }), /expected integer\|null/);
  assert.match(errs({ id: 'hrg-001', n: 1, lvl: 'C' }), /not in enum/);
  assert.match(errs({ id: 'hrg-001' }), /missing "n"/);
  assert.match(errs({ id: 'hrg-001', n: 1, extra: 1 }), /unexpected "extra"/);
  assert.match(errs({ id: 'hrg-001', n: 1, tags: [] }), /too few items/);
  assert.match(errs({ id: 'hrg-001', n: 1, tags: ['a', 'a'] }), /duplicate items/);
  assert.match(errs({ id: 'hrg-001', n: 1, tags: [''] }), /\/tags\/0: too short/);
  assert.match(errs({ id: 'hrg-001', n: Number.NaN }), /expected/);
});

test('validate: the real dataset passes the real schema', () => {
  const schema = JSON.parse(fs.readFileSync(new URL('../schema/resort.schema.json', import.meta.url), 'utf8'));
  const master = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
  assert.deepEqual(master.flatMap((r) => validate(r, schema).map((e) => `${r.id} ${e}`)), []);
});

// ---- evidence grading (RUBRICS.md: A = own page, or ≥ 2 independent sources)
const rec = (fact) => ({ checked_at: '2026-12-07', facts: { spa: { v: true, ...fact } }, upsides: [], downsides: [] });
const gradingWarnings = (fact) => validateRecord('way/1', rec(fact), '2026-12-08').warnings.filter((w) => /level A|duplicate/.test(w));

test('research grading: own page passes; chain homepage, single feed and duplicates warn', () => {
  assert.deepEqual(gradingWarnings({ lvl: 'A', src: ['https://www.casacook.com/el-gouna/facilities'] }), []);
  assert.match(gradingWarnings({ lvl: 'A', src: ['https://www.pickalbatros.com/'] }).join(), /bare homepage/);
  assert.match(gradingWarnings({ lvl: 'A', src: ['https://www.hotels.com/ho1', 'https://www.expedia.com/h1'] }).join(), /≥ 2 independent/);
  assert.deepEqual(gradingWarnings({ lvl: 'A', src: ['https://www.hotels.com/ho1', 'https://www.booking.com/hotel/eg/x.html'] }), []);
  assert.match(gradingWarnings({ lvl: 'B', src: ['https://a.example/x', 'https://a.example/x'] }).join(), /duplicate source/);
});
