// Offline tests for the ratings pipeline (no API keys, no network): node --test workflows/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll, fetchGoogle, fetchTripadvisor, haversineMetres } from './fetch_ratings.mjs';

const RESORT = { id: 'hrg-001', osm_ref: 'way/1', name: 'Test Resort', geo: { lat: 27.0, lng: 33.9 } };
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

test('haversine: ~111 km per degree of latitude', () => {
  const d = haversineMetres({ lat: 27, lng: 33.9 }, { lat: 28, lng: 33.9 });
  assert.ok(Math.abs(d - 111_195) < 200);
});

test('google: picks nearest rated place within range, sends key in header', async () => {
  let seenInit;
  const fetchImpl = async (_url, init) => {
    seenInit = init;
    return json({
      places: [
        { id: 'far', displayName: { text: 'Far' }, location: { latitude: 27.2, longitude: 33.9 }, rating: 4.9, userRatingCount: 9 },
        { id: 'near', displayName: { text: 'Near' }, location: { latitude: 27.001, longitude: 33.9 }, rating: 4.4, userRatingCount: 1234 },
      ],
    });
  };
  const r = await fetchGoogle(RESORT, { apiKey: 'k', fetchImpl });
  assert.equal(r.place_id, 'near');
  assert.equal(r.rating, 4.4);
  assert.equal(r.count, 1234);
  assert.equal(seenInit.headers['X-Goog-Api-Key'], 'k');
  assert.match(seenInit.headers['X-Goog-FieldMask'], /places\.rating/);
});

test('google: rejects same-named hotel outside 1.5 km', async () => {
  const fetchImpl = async () => json({ places: [{ id: 'x', location: { latitude: 27.05, longitude: 33.9 }, rating: 4 }] });
  assert.equal(await fetchGoogle(RESORT, { apiKey: 'k', fetchImpl }), null);
});

test('tripadvisor: search (miles) then details', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (url.includes('/search?')) return json({ data: [{ location_id: '42', name: 'Test', distance: '0.3' }] });
    return json({ name: 'Test Resort', rating: '4.5', num_reviews: '2100' });
  };
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl });
  assert.deepEqual([r.rating, r.count, r.location_id], [4.5, 2100, '42']);
  assert.ok(urls[1].includes('/location/42/details'));
});

test('fetchAll: keeps existing data on HTTP failure and reports it', async () => {
  const existing = { 'way/1': { google: { rating: 4.1, count: 10 } } };
  const { ratings, summary } = await fetchAll({
    seed: [RESORT], existing, keys: { google: 'k' }, gapMs: 0, log: () => {},
    fetchImpl: async () => json({ error: 'quota' }, 429),
  });
  assert.equal(ratings['way/1'].google.rating, 4.1);
  assert.deepEqual(summary.google, { matched: 0, unmatched: 0, failed: 1 });
});

test('fetchAll: skips providers without a key', async () => {
  let calls = 0;
  const { summary } = await fetchAll({
    seed: [RESORT], keys: {}, gapMs: 0, log: () => {}, fetchImpl: async () => { calls += 1; return json({}); },
  });
  assert.equal(calls, 0);
  assert.deepEqual(summary, {});
});
