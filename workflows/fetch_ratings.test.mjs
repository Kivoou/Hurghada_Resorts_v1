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
        { id: 'far', displayName: { text: 'Test Resort Far' }, location: { latitude: 27.2, longitude: 33.9 }, rating: 4.9, userRatingCount: 9 },
        { id: 'near', displayName: { text: 'Test Resort & Spa' }, location: { latitude: 27.001, longitude: 33.9 }, rating: 4.4, userRatingCount: 1234 },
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

test('google: rejects a same-named hotel more than 300 m away', async () => {
  const fetchImpl = async () => json({ places: [{ id: 'x', displayName: { text: 'Test Resort' }, location: { latitude: 27.05, longitude: 33.9 }, rating: 4 }] });
  const r = await fetchGoogle(RESORT, { apiKey: 'k', fetchImpl });
  assert.match(r.rejected, /Test Resort/);
  assert.equal(r.rating, undefined);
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

test('google: rejects a close place with an unrelated name', async () => {
  const fetchImpl = async () => json({ places: [{ id: 'y', displayName: { text: 'Completely Different Hostel' }, location: { latitude: 27.0005, longitude: 33.9 }, rating: 4.9 }] });
  const r = await fetchGoogle(RESORT, { apiKey: 'k', fetchImpl });
  assert.ok(r.rejected);
});

test('google: returns website, maps link and fetch time', async () => {
  const fetchImpl = async () => json({ places: [{ id: 'z', displayName: { text: 'Test Resort' }, location: { latitude: 27.0, longitude: 33.9 }, rating: 4.2, userRatingCount: 50, websiteUri: 'https://t.example', googleMapsUri: 'https://maps.example/z' }] });
  const r = await fetchGoogle(RESORT, { apiKey: 'k', fetchImpl });
  assert.equal(r.website, 'https://t.example');
  assert.equal(r.maps_url, 'https://maps.example/z');
  assert.match(r.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
});

test('HTTP errors carry the API explanation but never the key', async () => {
  const fetchImpl = async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'API key not valid. Please pass a valid API key.' } }) });
  await assert.rejects(
    () => fetchGoogle(RESORT, { apiKey: 'SECRET123', fetchImpl }),
    (error) => /HTTP 400/.test(error.message) && /API key not valid/.test(error.message) && !error.message.includes('SECRET123'),
  );
});

import { acceptGoogleMatch } from './fetch_ratings.mjs';

const place = (name, extra = {}) => ({ displayName: { text: name }, rating: 4.5, types: ['lodging', 'hotel'], ...extra });

test('acceptGoogleMatch: same name accepted up to 600 m, weak name only up to 300 m', () => {
  assert.equal(acceptGoogleMatch({ name: 'Mirage Bay Resort & Aqua Park' }, place('Mirage Bay Resort & Aqua Park'), 504), true);
  assert.equal(acceptGoogleMatch({ name: 'Mirage Bay Resort & Aqua Park' }, place('Mirage Bay Resort & Aqua Park'), 650), false);
  assert.equal(acceptGoogleMatch({ name: 'Zeta Palace Beach' }, place('Zeta Sunset Club'), 250), true); // shared distinctive word
  assert.equal(acceptGoogleMatch({ name: 'Zeta Palace Beach' }, place('Zeta Sunset Club'), 350), false);
});

test('acceptGoogleMatch: a spa/beauty business or attraction is not a hotel', () => {
  assert.equal(acceptGoogleMatch({ name: 'Ananea Hurghada' }, place('Ananea Hurghada', { types: ['spa', 'beauty_salon'] }), 80), false);
  assert.equal(acceptGoogleMatch({ name: 'Golden Beach Resort' }, place('Golden Beach Resort', { types: ['water_park', 'tourist_attraction'] }), 100), false);
});

test('fetchAll: one Google place is never given to two resorts (closest wins)', async () => {
  const A = { id: 'hrg-001', osm_ref: 'way/1', name: 'Test Resort', geo: { lat: 27.0, lng: 33.9 } };
  const B = { id: 'hrg-002', osm_ref: 'way/2', name: 'Test Resort Annex', geo: { lat: 27.0016, lng: 33.9 } };
  const fetchImpl = async () => json({ places: [{ id: 'same', displayName: { text: 'Test Resort' }, location: { latitude: 27.0003, longitude: 33.9 }, rating: 4.2, userRatingCount: 10, types: ['lodging'] }] });
  const { ratings } = await fetchAll({ seed: [A, B], keys: { google: 'k' }, gapMs: 0, log: () => {}, fetchImpl });
  assert.equal(ratings['way/1']?.google?.place_id, 'same'); // 33 m away
  assert.equal(ratings['way/2']?.google, undefined); // 142 m away: not used
});
