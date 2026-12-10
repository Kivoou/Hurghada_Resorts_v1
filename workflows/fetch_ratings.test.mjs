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

// ---- Tripadvisor (Terra API) fakes. 0.0009° of latitude ≈ 100 m.
const loc = (id, name, metresNorth, extra = {}) => ({
  id, names: [{ language: 'en', value: name, primary: true }],
  coordinates: { latitude: 27.0 + metresNorth / 111_195, longitude: 33.9 },
  status: { value: 'OPEN' },
  traveler_ratings: { overall: { rating: 4.5, count: 2100 } },
  urls: { tripadvisor: { main: `https://ta.example/${id}` } },
  ...extra,
});
const searchOf = (...locs) => ({ data: locs.map((l) => ({ location: l, matched_value: { language: 'en', value: l.names[0].value } })), pagination: { page: 1, size: 20, total_elements: locs.length, total_pages: 1 } });
/** Fake Terra: `search` is the body of /locations/search, `details` maps id → body of /locations/{id}. Records every request. */
const terraFake = (search, details = {}) => {
  const sent = [];
  const fetchImpl = async (url, init) => {
    sent.push({ url, init });
    if (url.includes('/locations/search')) return json(search);
    const id = url.match(/\/locations\/(\d+)/)[1];
    return json(details[id] ?? {}, details[id] ? 200 : 404);
  };
  return { fetchImpl, sent };
};

test('tripadvisor: ONE search call, key in the X-API-Key header only, hotels in Egypt', async () => {
  const { fetchImpl, sent } = terraFake(searchOf(loc(42, 'Test Resort & Spa', 250)));
  const r = await fetchTripadvisor(RESORT, { apiKey: 'SECRET123', fetchImpl });
  assert.deepEqual([r.rating, r.count, r.location_id], [4.5, 2100, '42']);
  assert.ok(Math.abs(r.distance_m - 250) < 5);
  assert.equal(r.url, 'https://ta.example/42');
  assert.match(r.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].init.headers['X-API-Key'], 'SECRET123');
  assert.ok(!sent[0].url.includes('SECRET123'), 'the key is never in the URL');
  assert.match(sent[0].url, /^https:\/\/terra\.tripadvisor\.com\/api\/locations\/search\?/);
  const q = new URL(sent[0].url).searchParams;
  assert.deepEqual([q.get('query'), q.get('country_code'), q.get('category'), q.get('search_type'), q.get('size')], ['Test Resort', 'EG', 'HOTEL', 'NAME', '20']);
});

test('tripadvisor: the full profile is kept, except the per-language review counts', async () => {
  const rich = loc(42, 'Test Resort', 50, {
    geo: 'El Gouna', geo_id: 297548, photos: { total_count: 2831 }, official_email: 'a@b.c',
    phone_numbers: [{ value: '+20 1', type: 'phone' }],
    addresses: [{ formatted: 'Kite Center Street, El Gouna', country_code: 'EG' }],
    descriptions: [{ language: 'en', value: '129 rooms' }],
    traveler_ratings: {
      overall: { rating: 4.8, count: 1739, icon_url: 'https://ta.example/icon.png' },
      breakdowns: [{ count: 1535, rating: 5, rating_name: 'Excellent' }],
      subratings: [{ type: 'SERVICE', type_name: 'Service', rating: 4.8, count: 747 }],
      language_counts: [{ language: 'en', count: 1077 }],
    },
  });
  const { fetchImpl } = terraFake(searchOf(rich));
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl });
  assert.equal(r.profile.photos.total_count, 2831);
  assert.equal(r.profile.official_email, 'a@b.c');
  assert.equal(r.profile.addresses[0].formatted, 'Kite Center Street, El Gouna');
  assert.equal(r.profile.descriptions[0].value, '129 rooms');
  assert.equal(r.profile.traveler_ratings.overall.icon_url, 'https://ta.example/icon.png');
  assert.equal(r.profile.traveler_ratings.breakdowns[0].rating_name, 'Excellent');
  assert.equal(r.profile.traveler_ratings.subratings[0].type_name, 'Service');
  assert.equal(r.profile.traveler_ratings.language_counts, undefined, 'language counts are not kept');
  assert.ok(!('language_counts' in r.profile.traveler_ratings));
  assert.equal(rich.traveler_ratings.language_counts.length, 1, 'the API object itself is not mutated');
});

test('tripadvisor: the best NAME match wins, not the closest hotel', async () => {
  const { fetchImpl } = terraFake(searchOf(loc(7, 'Neighbour Palace', 100), loc(42, 'Test Resort', 400)));
  assert.equal((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl })).location_id, '42');
});

test('tripadvisor: the primary entry of names[] is the name', async () => {
  const l = loc(5, 'ignored', 50, { names: [{ language: 'de', value: 'Anderer Name', primary: false }, { language: 'en', value: 'Test Resort', primary: true }] });
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: terraFake(searchOf(l)).fetchImpl });
  assert.equal(r.matched_name, 'Test Resort');
});

test('tripadvisor: an unrelated name nearby is rejected, not attached', async () => {
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: terraFake(searchOf(loc(9, 'Completely Different Hostel', 20))).fetchImpl });
  assert.match(r.rejected, /no similar name/);
  assert.equal(r.rating, undefined);
});

test('tripadvisor: same name too far, or a weak name match beyond 300 m, is rejected', async () => {
  const far = terraFake(searchOf(loc(1, 'Test Resort', 3500))).fetchImpl;
  assert.match((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: far })).rejected, /Test Resort.* 3500 m/);
  const edge = (m) => terraFake(searchOf(loc(1, 'Test Resort', m))).fetchImpl;
  assert.equal((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: edge(2900) })).location_id, '1'); // same name up to 3000 m (was 1500 m)
  assert.ok((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: edge(3100) })).rejected);
  const zeta = { ...RESORT, name: 'Zeta Palace Beach' };
  const weak = (m) => terraFake(searchOf(loc(2, 'Zeta Sunset Club', m))).fetchImpl;
  assert.equal((await fetchTripadvisor(zeta, { apiKey: 'k', fetchImpl: weak(250) })).location_id, '2');
  assert.ok((await fetchTripadvisor(zeta, { apiKey: 'k', fetchImpl: weak(400) })).rejected);
});

test('tripadvisor: no results → null; a closed hotel is rejected; an unrated one is rejected', async () => {
  assert.equal(await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: terraFake(searchOf()).fetchImpl }), null);
  const closed = terraFake(searchOf(loc(3, 'Test Resort', 10, { status: { value: 'CLOSED' } }))).fetchImpl;
  assert.match((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: closed })).rejected, /permanently closed/);
  const bare = loc(4, 'Test Resort', 10, { traveler_ratings: undefined });
  const unrated = terraFake(searchOf(bare), { 4: bare }).fetchImpl;
  assert.match((await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: unrated })).rejected, /no rating/);
});

test('tripadvisor: a search hit without a rating triggers ONE details call', async () => {
  const bare = loc(6, 'Test Resort', 10, { traveler_ratings: undefined });
  const { fetchImpl, sent } = terraFake(searchOf(bare), { 6: loc(6, 'Test Resort', 10, { traveler_ratings: { overall: { rating: 4.1, count: 88 } } }) });
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl });
  assert.deepEqual([r.rating, r.count], [4.1, 88]);
  assert.equal(sent.length, 2);
  assert.match(sent[1].url, /\/locations\/6\?/);
});

test("tripadvisor: an HTTP error shows Terra's own explanation but never the key", async () => {
  const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ title: 'Unauthorized', detail: 'API key has not been found' }) });
  await assert.rejects(
    () => fetchTripadvisor(RESORT, { apiKey: 'SECRET123', fetchImpl }),
    (error) => /HTTP 401/.test(error.message) && /API key has not been found/.test(error.message) && !error.message.includes('SECRET123'),
  );
});

test('fetchAll: one Tripadvisor listing is never given to two resorts (closest wins); misses keep their reason', async () => {
  const A = { id: 'hrg-001', osm_ref: 'way/1', name: 'Test Resort', geo: { lat: 27.0, lng: 33.9 } };
  const B = { id: 'hrg-002', osm_ref: 'way/2', name: 'Test Resort Annex', geo: { lat: 27.0016, lng: 33.9 } };
  const { fetchImpl } = terraFake(searchOf(loc(5, 'Test Resort', 30)));
  const { ratings, summary } = await fetchAll({ seed: [A, B], keys: { ta: 'k' }, gapMs: 0, log: () => {}, fetchImpl });
  assert.equal(ratings['hrg-001'].ta.location_id, '5'); // 30 m away
  assert.equal(ratings['hrg-002'].ta, undefined);
  assert.match(ratings['hrg-002'].ta_miss.reason, /same place as hrg-001/);
  assert.deepEqual([summary.ta.matched, summary.ta.unmatched], [1, 1]);
});

test('fetchAll: keeps existing data on HTTP failure and reports it', async () => {
  const existing = { 'hrg-001': { google: { rating: 4.1, count: 10 } } };
  // forced, so the failing request is actually sent
  const recheck = ['hrg-001'];
  const { ratings, summary } = await fetchAll({
    seed: [RESORT], existing, recheck, keys: { google: 'k' }, gapMs: 0, log: () => {},
    fetchImpl: async () => json({ error: 'quota' }, 429),
  });
  assert.equal(ratings['hrg-001'].google.rating, 4.1);
  assert.deepEqual(summary.google, { matched: 0, unmatched: 0, failed: 1, skipped: 0 });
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

import { acceptGoogleMatch, explainMiss } from './fetch_ratings.mjs';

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
  assert.equal(ratings['hrg-001']?.google?.place_id, 'same'); // 33 m away
  assert.equal(ratings['hrg-002']?.google, undefined); // 142 m away: not used
});


test('saved results are never fetched again unless a re-check is requested', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return json({ places: [{ id: 'p1', displayName: { text: 'Test Resort' }, location: { latitude: 27.0, longitude: 33.9 }, rating: 4.4, userRatingCount: 7, types: ['lodging'] }] }); };
  const base = { seed: [RESORT], keys: { google: 'k' }, gapMs: 0, log: () => {}, fetchImpl };

  const first = await fetchAll({ ...base });
  assert.equal(calls, 1);
  assert.equal(first.ratings['hrg-001'].google.rating, 4.4);

  const second = await fetchAll({ ...base, existing: first.ratings }); // normal run: nothing to do
  assert.equal(calls, 1, 'no new request for a saved resort');
  assert.deepEqual(second.summary.google, { matched: 0, unmatched: 0, failed: 0, skipped: 1 });

  await fetchAll({ ...base, existing: first.ratings, recheck: ['hrg-099'] }); // other id: still skipped
  assert.equal(calls, 1);

  const forced = await fetchAll({ ...base, existing: first.ratings, recheck: ['hrg-001'] });
  assert.equal(calls, 2, 'explicit re-check sends a request');
  assert.equal(forced.ratings['hrg-001'].google.place_id, 'p1'); // own place is not blocked by its own earlier claim

  await fetchAll({ ...base, existing: first.ratings, recheck: 'all' });
  assert.equal(calls, 3);
});

test('a "no match" is saved too, so it is not asked again', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return json({ places: [] }); };
  const base = { seed: [RESORT], keys: { google: 'k' }, gapMs: 0, log: () => {}, fetchImpl };
  const first = await fetchAll({ ...base });
  assert.ok(first.ratings['hrg-001'].google_miss.at);
  await fetchAll({ ...base, existing: first.ratings });
  assert.equal(calls, 1);
});

test('explainMiss: every kind of "not used" gets a plain-English comment', () => {
  assert.match(explainMiss('no result nearby'), /no hotel for this name/);
  assert.match(explainMiss('rejected "Selena Bay Resort & beach" at 5077392 m'), /5077 km.*almost certainly wrong/);
  assert.match(explainMiss('rejected "Rewaya Inn" at 3500 m'), /3500 m.*limit 3000 m/);
  assert.match(explainMiss('rejected "Zeta Club" at 400 m'), /partly matches.*within 300 m/);
  assert.match(explainMiss('rejected no similar name among 3 results (first: "X Hostel")'), /none with a similar name.*X Hostel/);
  assert.match(explainMiss('rejected "Old Hotel": permanently closed on Tripadvisor'), /permanently closed/);
  assert.match(explainMiss('rejected "New Hotel": no rating published'), /no rating/);
  assert.match(explainMiss('same place as hrg-012'), /already given to hrg-012/);
  assert.match(explainMiss('something else'), /^Not used: something else/);
});

test("explainMiss: Google misses are explained with Google's own rule, never Tripadvisor's", () => {
  const near = explainMiss('rejected "Hotel Beirut Beach" at 53 m', 'google');
  assert.match(near, /^Google's nearest result "Hotel Beirut Beach" is 53 m/);
  assert.match(near, /same name within 600 m.*shared distinctive word within 300 m/);
  assert.doesNotMatch(near, /Tripadvisor|3000/);
  assert.match(explainMiss('same place as hrg-074', 'google'), /^Google's place was already given to hrg-074/);
  assert.match(explainMiss('rejected "Zeta Club" at 400 m'), /^Tripadvisor's closest match/); // default stays Tripadvisor
});

test('a resort that is not used is saved with a reason AND a comment', async () => {
  const fetchImpl = async () => json({ data: [] });
  const { ratings } = await fetchAll({ seed: [RESORT], keys: { ta: 'k' }, gapMs: 0, log: () => {}, fetchImpl });
  assert.equal(ratings['hrg-001'].ta_miss.reason, 'no result nearby');
  assert.match(ratings['hrg-001'].ta_miss.comment, /no hotel for this name/);
});

test('tripadvisor: duplicate listings of one hotel → the rated one with most reviews wins, not the unrated twin', async () => {
  const { fetchImpl, sent } = terraFake(searchOf(
    loc(1, 'Test Resort', 160, { traveler_ratings: undefined }), // exact name, but no rating (duplicate page)
    loc(2, 'Test Resort Hurghada', 165, { traveler_ratings: { overall: { rating: 3.9, count: 2563 } } }),
    loc(3, 'ZYA Test Resort', 160, { traveler_ratings: { overall: { rating: 4.7, count: 34 } } }),
  ));
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl });
  assert.deepEqual([r.rating, r.count, r.location_id], [3.9, 2563, '2']);
  assert.equal(sent.length, 1, 'no details call needed');
});

test('tripadvisor: aliases are searched instead of the OSM name, and an alias name can match', async () => {
  const { fetchImpl, sent } = terraFake(searchOf(loc(7, 'Brand New Name Resort', 120)));
  const r = await fetchTripadvisor({ ...RESORT, aliases: ['Brand New Name Resort'] }, { apiKey: 'k', fetchImpl });
  assert.deepEqual([r.rating, r.location_id], [4.5, '7']);
  assert.equal(sent.length, 1);
  assert.equal(new URL(sent[0].url).searchParams.get('query'), 'Brand New Name Resort');
  const none = terraFake(searchOf(loc(7, 'Brand New Name Resort', 120)));
  const r2 = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl: none.fetchImpl });
  assert.ok(r2.rejected, 'without the alias the name does not match');
});

test('tripadvisor: a former name listed in names[] counts as a name match', async () => {
  const hotel = loc(9, 'V Grand New Brand', 134, { names: [{ language: 'en', value: 'V Grand New Brand', primary: true }, { language: 'en', value: 'test resort beach hotel', primary: false }] });
  const { fetchImpl } = terraFake(searchOf(hotel));
  const r = await fetchTripadvisor(RESORT, { apiKey: 'k', fetchImpl });
  assert.deepEqual([r.location_id, r.matched_name], ['9', 'V Grand New Brand']);
});

test('google: a researched alias (renamed hotel) counts as the same name', () => {
  const place = { displayName: { text: 'SRNTY Sahl Hasheesh' }, rating: 4.8, types: ['lodging'] };
  const old = { name: 'Serenity Sky Arc Sahl Hasheesh' };
  assert.equal(acceptGoogleMatch(old, place, 68), false);
  assert.equal(acceptGoogleMatch({ ...old, aliases: ['SRNTY Sahl Hasheesh'] }, place, 68), true);
});
