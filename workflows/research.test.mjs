import test from 'node:test';
import assert from 'node:assert/strict';
import { distancesFor, haversineKm, isDone, validateRecord } from './lib/research.mjs';

const U = 'https://example.com/page';
const up = (t, n = 2) => ({ t, n, src: [U] });
const good = () => ({
  checked_at: '2026-12-01',
  facts: {
    year_built: { v: 1997, lvl: 'B', src: [U] },
    renovation: { v: 2018, lvl: 'B', src: [U] },
    website: { v: 'https://hotel.example.com', lvl: 'A', src: [U] },
    board: { v: 'All Inclusive', lvl: 'B', src: [U] },
    price_tier: { v: 2, lvl: 'C', src: [] },
    beach_type: { v: 'house_reef', lvl: 'B', src: [U] },
    guest_profile: { v: ['family', 'divers'], lvl: 'B', src: [U] },
    dining: { v: { buffet: { n: 2, ai: 'included' }, a_la_carte: { n: 3, ai: 'limited' }, bars: { n: 5, ai: 'included' }, cafes: { n: 1, ai: 'extra' } }, lvl: 'B', src: [U] },
  },
  upsides: [up('Great house reef'), up('Spacious rooms'), up('Good food variety')],
  downsides: [up('Dated interiors'), up('Crowded reef at peak'), up('Slow check-in')],
  period: '2024-2026',
});
const run = (mutate) => { const r = good(); mutate(r); return validateRecord('way/1', r, '2026-12-07'); };

test('a good record has no errors and is done', () => {
  const r = good();
  assert.deepEqual(validateRecord('way/1', r, '2026-12-07').errors, []);
  assert.equal(isDone(r), true);
});

// Deliberately broken records: the validator must catch every one.
const BROKEN = {
  'level A without source': (r) => { r.facts.website.src = []; },
  'unknown level': (r) => { r.facts.board.lvl = 'Z'; },
  'rating out of scale': (r) => { r.facts.hc = { v: { rating: 7, count: 10 }, lvl: 'B', src: [U] }; },
  'year built impossible': (r) => { r.facts.year_built.v = 1850; },
  'renovation before build': (r) => { r.facts.renovation.v = 1990; },
  'future check date': (r) => { r.checked_at = '2027-01-01'; },
  'non-https source': (r) => { r.facts.board.src = ['http://insecure.example.com']; },
  'dining count too high': (r) => { r.facts.dining.v.bars.n = 99; },
  'dining bad status': (r) => { r.facts.dining.v.cafes.ai = 'maybe'; },
  'unknown field': (r) => { r.facts.magic = { v: 1, lvl: 'B', src: [U] }; },
  'upside too long': (r) => { r.upsides[0].t = 'one two three four five six seven eight nine ten eleven twelve thirteen'; },
  'duplicate downside': (r) => { r.downsides[1].t = r.downsides[0].t; },
  'review period missing': (r) => { delete r.period; },
  'conflict without alternatives': (r) => { r.facts.board.lvl = 'X'; },
  'guest profile duplicate': (r) => { r.facts.guest_profile.v = ['family', 'family']; },
};
for (const [name, mutate] of Object.entries(BROKEN)) {
  test(`validator rejects: ${name}`, () => {
    assert.ok(run(mutate).errors.length > 0, `"${name}" should produce an error`);
  });
}

test('warnings: single-source point, too few downsides, stale rating, consistency', () => {
  const { errors, warnings } = run((r) => {
    r.upsides[0].n = 1;
    r.downsides.pop();
    r.facts.ta = { v: { rating: 4.5, count: 100 }, lvl: 'C', src: [], at: '2025-01-01' };
    r.facts.min_age = { v: 18, lvl: 'B', src: [U] };
    r.facts.kids_club = { v: true, lvl: 'B', src: [U] };
  });
  assert.deepEqual(errors, []);
  const text = warnings.join('\n');
  assert.match(text, /single source/);
  assert.match(text, /only 2/);
  assert.match(text, /older than 12 months/);
  assert.match(text, /kids_club/);
});

test('isDone needs ≥ 3 upsides and ≥ 3 downsides and core fields', () => {
  const r = good(); r.downsides.pop();
  assert.equal(isDone(r), false);
  const r2 = good(); delete r2.facts.dining;
  assert.equal(isDone(r2), false);
});

test('distances: airport and nearest town', () => {
  assert.ok(Math.abs(haversineKm({ lat: 27, lng: 33.9 }, { lat: 28, lng: 33.9 }) - 111.2) < 0.5);
  const d = distancesFor({ lat: 27.395, lng: 33.69 }); // El Gouna
  assert.equal(d.town, 'El Gouna (Abu Tig Marina)');
  assert.ok(d.airport_km > 25 && d.airport_km < 40);
});

test('freshness: no limit by default; an explicit limit hides old Google data and recomputes the score', async () => {
  const { applyFreshness, GOOGLE_MAX_AGE_DAYS } = await import('../src/lib/freshness.js');
  assert.equal(GOOGLE_MAX_AGE_DAYS, null, 'limit is lifted');
  const base = { google_rating: 4.5, google_count: 500, hc_rating: null, hc_count: null, ta_rating: null, ta_count: null, composite_score: 80 };
  const now = Date.parse('2026-12-07T00:00:00Z');
  const old = { ...base, google_fetched_at: '2025-01-01T00:00:00Z' };
  assert.equal(applyFreshness(old, now).google_rating, 4.5, 'default: never hidden');
  const stale = applyFreshness(old, now, 30);
  assert.equal(stale.google_rating, null);
  assert.equal(stale.composite_score, null);
  assert.equal(stale.google_expired, true);
  assert.equal(applyFreshness({ ...base, google_fetched_at: '2026-12-01T00:00:00Z' }, now, 30).google_rating, 4.5);
});
