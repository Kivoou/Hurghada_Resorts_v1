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

import { compactName, namesEquivalent } from './lib/names.mjs';

test('namesEquivalent: same hotel despite spelling, fillers or suffixes (real cases from the Google run)', () => {
  assert.ok(namesEquivalent('Steigenberger Al Dau Beach', 'Steigenberger ALDAU Beach Hotel'));
  assert.ok(namesEquivalent('Beach Albatros Resort', 'Beach Albatros Resort'));
  assert.ok(namesEquivalent('Iberotel Makadi Beach', 'Iberotel Makadi Beach by JAZ'));
  assert.ok(namesEquivalent('Albatros Makadi Resort', 'Albatros makadi resort'));
  assert.ok(namesEquivalent('Desert Rose Resort', 'Desert Rose'));
  assert.ok(namesEquivalent('Pharaoh Azur Beach Resort', 'Pharaoh Azur Resort - Hurghada'));
  assert.equal(compactName('Mövenpick Resort & Spa'), 'movenpick');
});

test('namesEquivalent: different hotels are not equivalent', () => {
  assert.equal(namesEquivalent('Serenity Alma Heights', 'Serenity Fun City Resort'), false);
  assert.equal(namesEquivalent('Golden 5 City', 'Golden 5 Paradise Resort'), false);
  assert.equal(namesEquivalent('Shedwan Golden Beach Hotel', 'Sand Beach Resort'), false);
  assert.equal(namesEquivalent('Ananea Hurghada', 'Ananea spa and beauty'), false);
});
