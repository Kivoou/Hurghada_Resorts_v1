import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { taDetail } from './lib/ta_detail.mjs';

test('taDetail maps sub-ratings and fills the star spread 1→5 with zeros', () => {
  const ta = { url: 'https://ta/x', profile: { traveler_ratings: {
    subratings: [{ type: 'RATE_CLEANLINESS', rating: 4.5 }, { type: 'RATE_VALUE', rating: 4 }, { type: 'RATE_UNKNOWN', rating: 3 }],
    breakdowns: [{ rating: 5, count: 10 }, { rating: 1, count: 2 }],
  } } };
  assert.deepEqual(taDetail(ta), { ta_sub: { cleanliness: 4.5, value: 4 }, ta_spread: [2, 0, 0, 0, 10], ta_url: 'https://ta/x' });
});

test('taDetail returns nulls when no profile is stored', () => {
  assert.deepEqual(taDetail(undefined), { ta_sub: null, ta_spread: null, ta_url: null });
  assert.deepEqual(taDetail({ profile: { traveler_ratings: { breakdowns: [{ rating: 5, count: 0 }] } } }).ta_spread, null);
});

test('match review: listed platforms stay visible but leave the composite score', () => {
  const review = JSON.parse(fs.readFileSync(new URL('./match_review.json', import.meta.url), 'utf8'));
  const resorts = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
  for (const [id, { platforms }] of Object.entries(review).filter(([k]) => !k.startsWith('_'))) {
    const r = resorts.find((x) => x.id === id);
    assert.ok(r, `${id} exists`);
    for (const p of platforms) if (r[`${p}_rating`] != null) assert.ok(r.match_unverified.includes(p), `${id} ${p} flagged`);
    const others = ['google', 'hc', 'ta'].filter((p) => !r.match_unverified.includes(p) && r[`${p}_rating`] != null);
    if (!others.length) assert.equal(r.composite_score, null, `${id}: no verified platform → no score`);
  }
});

test('every guest point has a one-line headline of at most 19 characters', () => {
  const resorts = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
  for (const r of resorts) for (const x of [...(r.research?.upsides ?? []), ...(r.research?.downsides ?? [])]) {
    assert.ok(x.s, `${r.id}: no headline for "${x.t}"`);
    assert.ok(x.s.length <= 19, `${r.id}: "${x.s}" too long`);
  }
});
