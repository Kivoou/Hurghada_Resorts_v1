// Scoring model tests: the composite score ranks the whole dashboard (src/scoring.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCompositeScore, normalizeRating, platformBreakdown, PLATFORM_SCALES } from './scoring.js';

const r = (o) => ({ google_rating: null, google_count: null, hc_rating: null, hc_count: null, ta_rating: null, ta_count: null, ...o });

test('normalizeRating maps each scale onto 0..1 and clamps', () => {
  assert.equal(normalizeRating(1, PLATFORM_SCALES.ta), 0);
  assert.equal(normalizeRating(5, PLATFORM_SCALES.ta), 1);
  assert.equal(normalizeRating(6, PLATFORM_SCALES.hc), 1);
  assert.equal(normalizeRating(3.5, PLATFORM_SCALES.hc), 0.5);
  assert.equal(normalizeRating(9, PLATFORM_SCALES.google), 1);
});

test('unrated resort scores null; breakdown omits missing platforms', () => {
  assert.equal(computeCompositeScore(r({})), null);
  assert.deepEqual(platformBreakdown(r({ ta_rating: 4, ta_count: 10 })).map((p) => p.key), ['ta']);
});

test('golden values: fixed inputs give fixed scores (change only with an ADR)', () => {
  assert.equal(computeCompositeScore(r({ ta_rating: 4.8, ta_count: 1740, hc_rating: 5.8, hc_count: 400, google_rating: 4.9, google_count: 4303 })), 92.2); // = hrg-001, reproduced independently
  assert.equal(computeCompositeScore(r({ ta_rating: 5, ta_count: 1 })), 72.1);
  assert.equal(computeCompositeScore(r({ ta_rating: 1, ta_count: 100000 })), 0.2);
});

test('shrinkage: more reviews at the same rating move the score away from the prior', () => {
  const few = computeCompositeScore(r({ ta_rating: 4.8, ta_count: 20 }));
  const many = computeCompositeScore(r({ ta_rating: 4.8, ta_count: 20000 }));
  assert.ok(many > few, `${many} > ${few}`);
  const lowFew = computeCompositeScore(r({ ta_rating: 2, ta_count: 20 }));
  const lowMany = computeCompositeScore(r({ ta_rating: 2, ta_count: 20000 }));
  assert.ok(lowMany < lowFew, `${lowMany} < ${lowFew}`);
});

test('monotonic: a better rating never lowers the score; bounded 0..100', () => {
  let prev = -1;
  for (let x = 1; x <= 5; x += 0.1) {
    const s = computeCompositeScore(r({ ta_rating: x, ta_count: 500, hc_rating: 5, hc_count: 500 }));
    assert.ok(s >= prev && s >= 0 && s <= 100, `${x}: ${s}`);
    prev = s;
  }
});
