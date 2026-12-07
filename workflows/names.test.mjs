import test from 'node:test';
import assert from 'node:assert/strict';
import { sharesDistinctiveWord } from './lib/names.mjs';

test('same resort under different OSM names matches', () => {
  assert.ok(sharesDistinctiveWord('Mövenpick Resort & Spa El Gouna', 'Mövenpick Resort & Spa'));
  assert.ok(sharesDistinctiveWord('Al Kasr Sahl Hasheesh', 'Al Kasr'));
  assert.ok(sharesDistinctiveWord('Lotus Bay Resort Safaga', 'Lotus Bay Hotel'));
});

test('neighbours sharing only generic, place or chain words do not match', () => {
  // Real mis-matches caught when location alone was used:
  assert.equal(sharesDistinctiveWord('Al Mas Palace', 'Golden 5 City'), false);
  assert.equal(sharesDistinctiveWord('Titanic Palace', 'Jaz Aquamarine'), false);
  assert.equal(sharesDistinctiveWord('Caves Beach Resort', 'Three Corners Sunny Beach'), false);
  // Same chain, different hotels:
  assert.equal(sharesDistinctiveWord('SUNRISE Crystal Bay Resort', 'SUNRISE Select Garden Beach Resort & Spa'), false);
});
