// Offline tests for the selection rules with a synthetic snapshot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, displayName, selectResorts, zoneFor } from './select_resorts.mjs';

// Straight north–south coastline along lng 33.90.
const coastline = [[[26.7, 33.9], [27.45, 33.9]]];
const M_LNG = 1 / (111_320 * Math.cos((27 * Math.PI) / 180)); // degrees per metre east
const M_LAT = 1 / 111_320;

/** Square site `sizeM` wide whose east edge sits `gapM` west of the coast. */
function site(id, name, lat, { gapM = 50, sizeM = 200, stars, point = false } = {}) {
  const east = 33.9 - gapM * M_LNG;
  const west = east - sizeM * M_LNG;
  const half = (sizeM / 2) * M_LAT;
  return {
    osm_ref: `way/${id}`,
    tags: { name, tourism: 'hotel', ...(stars ? { stars: String(stars) } : {}) },
    center: { lat, lng: (east + west) / 2 },
    bounds: point ? null : { south: lat - half, north: lat + half, west, east },
  };
}

test('zones follow latitude bands', () => {
  assert.equal(zoneFor(27.4), 'El Gouna');
  assert.equal(zoneFor(27.0), 'Makadi Bay');
  assert.equal(zoneFor(26.75), 'Safaga');
});

test('displayName prefers English, rejects Arabic-only names', () => {
  assert.equal(displayName({ name: 'فندق', 'name:en': 'Hotel X' }), 'Hotel X');
  assert.equal(displayName({ name: 'فندق' }), null);
});

test('each rule removes what it should', () => {
  const hotels = [
    site(1, 'Good Resort', 27.0),
    site(2, 'Inland Resort', 27.01, { gapM: 2000 }), // R2
    site(3, 'Tiny Hotel', 26.99, { sizeM: 50 }), // R3 (0.25 ha)
    site(4, 'Sea Apartments', 26.98), // R4
    site(5, 'Good Resort Annex', 27.0003, { sizeM: 130 }), // R5 within 100 m (1.7 ha, passes R3)
    site(6, 'Point Five Star', 26.97, { point: true, stars: 5 }), // R3 fallback keeps
    site(7, 'Point Two Star', 26.96, { point: true, stars: 2 }), // R3 fallback drops
    { ...site(8, 'فندق', 26.965), tags: { name: 'فندق', tourism: 'hotel' } }, // R1
  ];
  const { selected, steps } = selectResorts({ hotels, coastline });
  assert.deepEqual(selected.map((s) => s.name).sort(), ['Good Resort', 'Point Five Star']);
  const removed = Object.fromEntries(steps.map((s) => [s.rule.split(' ')[0], s.removed]));
  assert.deepEqual(removed.R1, ['way/8']); // no displayable name → reported by OSM id
  assert.deepEqual(removed.R2, ['Inland Resort']);
  assert.deepEqual(removed.R3.sort(), ['Point Two Star', 'Tiny Hotel']);
  assert.deepEqual(removed.R4, ['Sea Apartments']);
  assert.deepEqual(removed.R5, ['Good Resort Annex']);
});

test('R7 keeps the largest N per zone, ranked', () => {
  const hotels = Array.from({ length: RULES.perZone + 3 }, (_, i) =>
    site(100 + i, `Makadi ${i}`, 26.96 + i * 0.003, { sizeM: 150 + i * 10 }));
  const { selected, zoneCandidates } = selectResorts({ hotels, coastline });
  assert.equal(zoneCandidates['Makadi Bay'], RULES.perZone + 3);
  assert.equal(selected.length, RULES.perZone);
  const top = selected.find((s) => s.zoneRank === 1);
  assert.equal(top.name, `Makadi ${RULES.perZone + 2}`); // largest site
});
