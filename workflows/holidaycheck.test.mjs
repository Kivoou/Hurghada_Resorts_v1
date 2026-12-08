import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHotelPage, cleanName, shortName, acceptHolidayCheck, scrapeResort, explainHcMiss } from './scrape_holidaycheck.mjs';

const ID = 'babd20e1-c0a9-48ed-85f9-d94447a27c7e';
const page = (extra = '') => `<script>..."geo":{"type":"Point","coordinates":[33.66751,27.42425]},"hotelId":"${ID}","name":"Casa Cook El Gouna - Adults Only","formerNames":${extra || 'undefined'},"stars":5,"phone":"x","recommendation":0.9871,"rating":5.8497,"reviewCount":400,"pictureCount":3...</script><script type=application/ld+json>{"aggregateRating":{"@type":"AggregateRating","bestRating":"10","ratingCount":"400","ratingValue":"9.7","worstRating":"1"}}</script>`;

test('parseHotelPage: native rating, count, recommendation, coordinates, former names', () => {
  const p = parseHotelPage(page('["Old Name"]'), ID);
  assert.deepEqual([p.rating, p.count, p.stars, p.jsonld_rating_10], [5.8497, 400, 5, 9.7]);
  assert.ok(Math.abs(p.recommend - 0.9871) < 1e-9);
  assert.deepEqual(p.geo, { lat: 27.42425, lng: 33.66751 });
  assert.deepEqual(p.former_names, ['Old Name']);
  assert.equal(parseHotelPage('<html>nothing</html>', ID), null);
});

test('cleanName: Cyrillic look-alikes and "(ex. …)" suffixes are removed', () => {
  assert.equal(cleanName('Sunrise Holidаys Resort'), 'Sunrise Holidays Resort');
  assert.equal(cleanName('Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort'), 'Seven Seas Jolie Bay Resort');
  assert.equal(shortName('Selena Bay beach resort'), 'Selena Bay');
});

test('acceptHolidayCheck: same name within 3 km, weak name only within 300 m', () => {
  const r = { name: 'Test Resort & Spa' };
  assert.equal(acceptHolidayCheck(r, [], ['Test Resort and Spa'], 2500), true);
  assert.equal(acceptHolidayCheck(r, [], ['Test Resort and Spa'], 3500), false);
  assert.equal(acceptHolidayCheck(r, [], ['Other Hotel'], 50), false);
  assert.equal(acceptHolidayCheck(r, ['Brand New Name'], ['Brand New Name'], 100), true, 'researched alias');
});

const fake = (search, pages) => async (url) => {
  const ok = (body, json) => ({ ok: true, status: 200, json: async () => body, text: async () => body });
  if (url.includes('/svc/search-mixer/search')) return ok(search, true);
  const id = url.match(/\/hi\/x\/([0-9a-f-]+)/)[1];
  return pages[id] ? ok(pages[id]) : { ok: false, status: 404 };
};
const entity = (id, name) => ({ id, name, classifier: 'HOTEL', parents: ['El Gouna', 'Ägypten'], alternativeNames: [], landingLink: `slug/${id}` });
const RESORT = { id: 'hrg-001', name: 'Casa Cook El Gouna', geo: { lat: 27.42499, lng: 33.66729 } };

test('scrapeResort: finds the page, reads the native rating, records distance', async () => {
  const r = await scrapeResort(RESORT, { fetchImpl: fake({ hotels: { entities: [entity(ID, 'Casa Cook El Gouna - Adults Only')] } }, { [ID]: page() }) });
  assert.deepEqual([r.rating, r.count, r.recommend_pct, r.hc_id], [5.8497, 400, 99, ID]);
  assert.ok(r.distance_m < 200);
  assert.match(r.url, /\/hi\/slug\/babd20e1/);
});

test('scrapeResort: a same-named hotel in another place is rejected with a comment', async () => {
  const far = page().replace('33.66751,27.42425', '33.9,27.9');
  const r = await scrapeResort(RESORT, { fetchImpl: fake({ hotels: { entities: [entity(ID, 'Casa Cook El Gouna - Adults Only')] } }, { [ID]: far }) });
  assert.match(r.miss.reason, /^rejected .* at \d+ m$/);
  assert.match(r.miss.comment, /not used/);
});

test('scrapeResort: nothing found, and 429 stops with code BLOCKED', async () => {
  const none = await scrapeResort(RESORT, { fetchImpl: fake({ hotels: { entities: [] } }, {}) });
  assert.equal(none.miss.reason, 'no hotel found');
  assert.match(explainHcMiss(none.miss.reason), /no hotel/);
  await assert.rejects(() => scrapeResort(RESORT, { fetchImpl: async () => ({ ok: false, status: 429 }) }), (e) => e.code === 'BLOCKED');
});

test('acceptHolidayCheck: single apartments named after a resort are not the resort', () => {
  assert.equal(acceptHolidayCheck({ name: 'Selena Bay Resort' }, [], ['Selena Bay Luxury Sea View 1BR Apartment'], 20), false);
  assert.equal(acceptHolidayCheck({ name: 'Sea Breeze Studios' }, [], ['Sea Breeze Studios'], 20), true);
});

test('scrapeResort: prefers the main page (most reviews) and rejects a few-review namesake', async () => {
  const ID2 = '11111111-2222-3333-4444-555555555555';
  const mk = (id, name, count) => page().replaceAll(ID, id).replace('"name":"Casa Cook El Gouna - Adults Only"', `"name":"${name}"`).replace('"reviewCount":400', `"reviewCount":${count}`);
  const search = { hotels: { entities: [entity(ID, 'Casa Cook El Gouna'), entity(ID2, 'Casa Cook El Gouna - The West Bay')] } };
  const r = await scrapeResort(RESORT, { fetchImpl: fake(search, { [ID]: mk(ID, 'Casa Cook El Gouna', 5000), [ID2]: mk(ID2, 'Casa Cook El Gouna - The West Bay', 458) }) });
  assert.equal(r.hc_id, ID);
  const namesake = await scrapeResort(RESORT, { fetchImpl: fake({ hotels: { entities: [entity(ID2, 'Casa Cook Garden')] } }, { [ID2]: mk(ID2, 'Casa Cook Garden', 3) }) });
  assert.match(namesake.miss.comment, /only partly matches/);
});

import { extractJson, parseHotelDetail } from './scrape_holidaycheck.mjs';

test('extractJson: bracket-matched JSON from embedded state, strings with braces survive, undefined → null', () => {
  const html = 'x"a":{"k":"va}l{ue","u":undefined,"n":[1,2,{"z":3}]},"b":1';
  assert.deepEqual(extractJson(html, 'a'), { k: 'va}l{ue', u: null, n: [1, 2, { z: 3 }] });
  assert.equal(extractJson(html, 'missing'), null);
});

test('parseHotelDetail: aspect ratings, traveller groups, tags, audiences, award', () => {
  const state = `"hotelId":"${ID}","stars":5,"pictureCount":1208,"latestAward":{"id":"x","category":"HOLIDAYCHECK_AWARD","year":2026},"ratingPerAspectGroup":[{"aspectGroup":"SERVICE","rating":5.93287},{"aspectGroup":"FOOD","rating":5.8}],"perTraveledWith":{"COUPLE":{"countUnarchived":256,"countArchived":2,"rating":5.8371,"recommendation":0.9837}},"reviewCalculations":{"uniqueSellingPoints":["KITESURFING","YOGA"]}`;
  const ld = JSON.stringify({ '@type': 'Hotel', address: { streetAddress: 'Kite street\r\n84513' }, amenityFeature: [{ name: 'Kitesurfen' }], audience: [{ name: 'Familie' }], availableLanguage: [{ name: 'Deutsch' }] });
  const d = parseHotelDetail(`<script>${state}</script><script type=application/ld+json>${ld}</script>`, ID);
  assert.deepEqual(d.aspects, { service: 5.9329, food: 5.8 });
  assert.deepEqual(d.by_traveler.couple, { count: 258, rating: 5.8371, recommend_pct: 98 });
  assert.deepEqual([d.tags, d.tag_codes, d.audiences, d.languages], [['Kitesurfen'], ['KITESURFING', 'YOGA'], ['Familie'], ['Deutsch']]);
  assert.deepEqual([d.award, d.photos, d.address], [{ category: 'HOLIDAYCHECK_AWARD', year: 2026 }, 1208, 'Kite street, 84513']);
});
