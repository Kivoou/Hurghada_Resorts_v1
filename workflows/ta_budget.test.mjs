// Offline tests for the Tripadvisor call budget and the one-resort probe (no key, no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBudget, meteredFetch, BudgetExceeded, TA_WEEKLY_LIMIT, WINDOW_MS, mergeLedgers, mergeLedgerFiles } from './lib/ta_budget.mjs';
import { fetchAll, plannedTaCalls } from './fetch_ratings.mjs';
import { probe, redact, fieldInventory } from './probe_tripadvisor.mjs';

const tmpLedger = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ta-ledger-')), 'ta_usage.json');
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const RESORT = { id: 'hrg-001', osm_ref: 'way/1', name: 'Test Resort', geo: { lat: 27.0, lng: 33.9 } };
const at = (m) => ({ latitude: String(27.0 + m / 111_195), longitude: '33.9' });
const TA = 'https://terra.tripadvisor.com/api';
const loc = (id, name, geo, extra = {}) => ({
  id, names: [{ language: 'en', value: name, primary: true }], coordinates: { latitude: geo.lat, longitude: geo.lng },
  status: { value: 'OPEN' }, traveler_ratings: { overall: { rating: 4.4, count: 50 } }, ...extra,
});
const metresNorth = (m) => ({ lat: 27.0 + m / 111_195, lng: 33.9 });

/** Terra fake that finds one listing named like the query, placed `m` metres north of the test resort; counts real requests. */
const terraFake = (m = 50) => {
  const sent = [];
  const fetchImpl = async (url) => {
    sent.push(url);
    const q = new URL(url).searchParams.get('query');
    return json({ data: [{ location: loc(42, q, metresNorth(m)) }], pagination: { page: 1, size: 20, total_elements: 1, total_pages: 1 } });
  };
  return { fetchImpl, sent };
};

test('hard cap is 300 and cannot be raised', () => {
  assert.equal(TA_WEEKLY_LIMIT, 300);
  assert.throws(() => createBudget({ file: tmpLedger(), limit: 301 }), /hard cap/);
});

test('spend: counted, persisted across instances, and the 301st call is refused without being recorded', () => {
  const file = tmpLedger();
  const a = createBudget({ file });
  for (let i = 0; i < 300; i += 1) a.spend({ endpoint: '/search' });
  assert.equal(createBudget({ file }).used(), 300, 'a fresh process sees the same count');
  assert.equal(createBudget({ file }).remaining(), 0);
  assert.throws(() => createBudget({ file }).spend({ endpoint: '/search' }), (e) => e instanceof BudgetExceeded && /300\/300/.test(e.message));
  assert.equal(createBudget({ file }).used(), 300, 'the refused call is not counted');
});

test('rolling 7-day window: older calls stop counting, newer ones do', () => {
  const file = tmpLedger();
  let t = Date.parse('2026-12-01T00:00:00Z');
  const b = createBudget({ file, now: () => t });
  b.spend(); // day 0
  t += 6 * 86_400_000 + 23 * 3_600_000; // 6 d 23 h later
  assert.equal(b.used(), 1);
  t += 2 * 3_600_000; // now 7 d 1 h after the call
  assert.equal(b.used(), 0);
  assert.equal(WINDOW_MS, 7 * 86_400_000);
});

test('any 7-day window holds at most 300 calls even when calls are spread over days', () => {
  const file = tmpLedger();
  let t = Date.parse('2026-12-01T00:00:00Z');
  const b = createBudget({ file, now: () => t });
  let spent = 0;
  for (let day = 0; day < 20; day += 1) {
    for (let i = 0; i < 200; i += 1) { try { b.spend(); spent += 1; } catch { /* refused */ } }
    t += 86_400_000;
  }
  const calls = JSON.parse(fs.readFileSync(file, 'utf8')).calls.map((c) => Date.parse(c.at)).sort((x, y) => x - y);
  for (const start of calls) assert.ok(calls.filter((c) => c >= start && c < start + WINDOW_MS).length <= 300);
  assert.ok(spent > 300 && spent < 4000);
});

test('fails closed on an unreadable or malformed ledger; a missing ledger counts as zero', () => {
  const file = tmpLedger();
  assert.equal(createBudget({ file }).used(), 0);
  fs.writeFileSync(file, '{not json');
  assert.throws(() => createBudget({ file }).used(), BudgetExceeded);
  fs.writeFileSync(file, JSON.stringify({ calls: [{ at: 'garbage' }] }));
  assert.throws(() => createBudget({ file }).spend(), BudgetExceeded);
});

test('meteredFetch: counts Tripadvisor requests before sending, even failed ones; ignores other hosts; never stores the key', async () => {
  const file = tmpLedger();
  const budget = createBudget({ file });
  const sent = [];
  const fetchImpl = async (url) => { sent.push(url); return json({}, url.includes('/42') ? 500 : 200); };
  const f = meteredFetch(budget, fetchImpl);
  const init = { headers: { 'X-API-Key': 'SECRET123' } };
  await f(`${TA}/locations/search?query=Test+Resort&country_code=EG`, init);
  await f(`${TA}/locations/42?version=1`, init); // HTTP 500, still counted
  await f('https://api.content.tripadvisor.com/api/v1/location/search?key=SECRET123&searchQuery=x'); // legacy host: metered too
  await f('https://places.googleapis.com/v1/places:searchText'); // not Tripadvisor
  assert.equal(budget.used(), 3);
  assert.equal(sent.length, 4);
  const ledger = fs.readFileSync(file, 'utf8');
  assert.ok(!ledger.includes('SECRET123') && !ledger.includes('key=') && !ledger.includes('X-API-Key'));
  const [search, details] = JSON.parse(ledger).calls;
  assert.deepEqual([search.endpoint, search.query], ['/locations/search', 'Test Resort']);
  assert.deepEqual([details.endpoint, details.location_id], ['/locations/{id}', '42']);
});

test('meteredFetch: when the window is full nothing is sent', async () => {
  const budget = createBudget({ file: tmpLedger(), limit: 1 });
  const { fetchImpl, sent } = terraFake();
  const f = meteredFetch(budget, fetchImpl);
  await f(`${TA}/locations/search?query=x`);
  await assert.rejects(() => f(`${TA}/locations/search?query=y`), BudgetExceeded);
  assert.equal(sent.length, 1);
});

test('plannedTaCalls: 2 per resort that would be asked; saved results and saved misses are free', () => {
  const seed = ['hrg-001', 'hrg-002', 'hrg-003', 'hrg-004'].map((id) => ({ id }));
  const existing = { 'hrg-001': { ta: { rating: 4 } }, 'hrg-002': { ta_miss: { reason: 'x' } } };
  assert.deepEqual(plannedTaCalls({ seed, existing }), { resorts: 2, calls: 4 });
  assert.deepEqual(plannedTaCalls({ seed, existing, recheck: ['hrg-001'] }), { resorts: 3, calls: 6 });
  assert.deepEqual(plannedTaCalls({ seed, existing, recheck: 'all' }), { resorts: 4, calls: 8 });
  assert.deepEqual(plannedTaCalls({ seed, existing, limit: 2 }), { resorts: 0, calls: 0 });
});

test('fetchAll: stops the whole run when the budget runs out and keeps what it already has', async () => {
  const seed = ['hrg-001', 'hrg-002', 'hrg-003'].map((id, i) => ({ id, osm_ref: `way/${i}`, name: `Test Resort ${i}`, geo: { lat: 27 + i, lng: 33.9 } }));
  const budget = createBudget({ file: tmpLedger(), limit: 2 }); // one call per resort: the third is refused
  const sent = [];
  const fetchImpl = async (url) => {
    sent.push(url);
    const q = new URL(url).searchParams.get('query');
    const r = seed.find((x) => x.name === q);
    return json({ data: [{ location: loc(100 + seed.indexOf(r), q, { lat: r.geo.lat + 0.0003, lng: r.geo.lng }) }] });
  };
  const { ratings, stopped } = await fetchAll({ seed, keys: { ta: 'k' }, gapMs: 0, log: () => {}, fetchImpl: meteredFetch(budget, fetchImpl) });
  assert.equal(stopped, true);
  assert.equal(sent.length, 2, 'exactly the budgeted number of requests reached the network');
  assert.equal(budget.used(), 2);
  assert.equal(ratings['hrg-001'].ta.rating, 4.4, 'resorts finished before the stop are kept');
  assert.equal(ratings['hrg-002'].ta.rating, 4.4);
  assert.equal(ratings['hrg-003'], undefined, 'later resorts were never attempted');
});

test('probe: sends ONE call, returns the complete raw body, no key anywhere in the record', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const { fetchImpl, sent } = terraFake(50);
  const r = await probe({ resort: RESORT, apiKey: 'SECRET123', budget, fetchImpl });
  assert.equal(sent.length, 1);
  assert.equal(budget.used(), 1);
  assert.equal(r.decision.location_id, '42');
  assert.equal(r.calls[0].body.data[0].location.traveler_ratings.overall.count, 50, 'the full response is kept, not just the fields we use');
  assert.ok(!JSON.stringify(r).includes('SECRET123'));
  assert.equal(redact(`${TA}/locations/search?query=x&key=ABC`), `${TA}/locations/search?query=x&key=***`);
});

test('probe: refuses before sending anything if 2 calls (worst case) do not fit', async () => {
  const tight = createBudget({ file: tmpLedger(), limit: 1 });
  const { fetchImpl, sent } = terraFake();
  await assert.rejects(() => probe({ resort: RESORT, apiKey: 'k', budget: tight, fetchImpl }), BudgetExceeded);
  assert.equal(sent.length, 0, 'nothing was sent');
  assert.equal(tight.used(), 0);
});

test('probe: a rejected match is reported with its reason; a rejected key (HTTP 401) is reported and still counted', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const far = await probe({ resort: RESORT, apiKey: 'k', budget, fetchImpl: terraFake(5000).fetchImpl });
  assert.match(far.decision.rejected, /Test Resort.* m/);
  assert.equal(budget.used(), 1);
  const denied = await probe({ resort: RESORT, apiKey: 'k', budget, fetchImpl: async () => json({ detail: 'API key has not been found' }, 401) });
  assert.match(denied.error, /HTTP 401.*API key has not been found/);
  assert.equal(denied.calls[0].status, 401);
  assert.equal(budget.used(), 2, 'a failed call is still counted');
});

test('probe: response headers are recorded; fieldInventory lists every path with its type', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const body = { data: [{ location: loc(42, 'Test Resort', metresNorth(50)) }] };
  const fetchImpl = async () => ({ ok: true, status: 200, headers: new Map([['x-ratelimit-remaining', '9']]), json: async () => body });
  const r = await probe({ resort: RESORT, apiKey: 'k', budget, fetchImpl });
  assert.equal(r.calls[0].headers['x-ratelimit-remaining'], '9');
  const inv = fieldInventory(body.data[0].location);
  assert.equal(inv['traveler_ratings.overall.rating'], 'number');
  assert.equal(inv['names'], 'array(1)');
  assert.equal(inv['names[].primary'], 'boolean');
});

// ---- ledger merge (two copies: main and branch ta-ledger) ----
test('mergeLedgers keeps every call from both copies, once, in time order', () => {
  const a = { calls: [{ at: '2026-12-07T10:00:00.000Z', endpoint: '/locations/search', query: 'A' }, { at: '2026-12-07T11:00:00.000Z', endpoint: '/locations/search', query: 'B' }] };
  const b = { calls: [{ at: '2026-12-07T11:00:00.000Z', endpoint: '/locations/search', query: 'B' }, { at: '2026-12-07T09:00:00.000Z', endpoint: '/locations/{id}', location_id: '7' }] };
  const m = mergeLedgers(a, b);
  assert.equal(m.calls.length, 3);
  assert.deepEqual(m.calls.map((c) => c.at), ['2026-12-07T09:00:00.000Z', '2026-12-07T10:00:00.000Z', '2026-12-07T11:00:00.000Z']);
  assert.equal(m.limit, TA_WEEKLY_LIMIT);
});

test('mergeLedgers never loosens the budget and fails closed on a malformed copy', () => {
  const big = { calls: Array.from({ length: 50 }, (_, i) => ({ at: new Date(Date.UTC(2026, 11, 7, 0, i)).toISOString(), query: `q${i}` })) };
  assert.equal(mergeLedgers(big, { calls: [] }).calls.length, 50);
  assert.equal(mergeLedgers(big, null).calls.length, 50);
  assert.throws(() => mergeLedgers(big, { calls: [{ at: 'not a date' }] }), BudgetExceeded);
  assert.throws(() => mergeLedgers({ nope: 1 }), BudgetExceeded);
});

test('mergeLedgerFiles: budget after merge counts calls from both files', () => {
  const now = Date.parse('2026-12-08T12:00:00.000Z');
  const fileA = tmpLedger();
  const fileB = tmpLedger();
  const call = (h, q) => ({ at: new Date(now - h * 3600e3).toISOString(), endpoint: '/locations/search', query: q });
  fs.writeFileSync(fileA, JSON.stringify({ calls: [call(1, 'a'), call(2, 'b')] }));
  fs.writeFileSync(fileB, JSON.stringify({ calls: [call(2, 'b'), call(3, 'c'), call(4, 'd')] }));
  assert.equal(mergeLedgerFiles(fileA, fileB), 4);
  assert.equal(createBudget({ file: fileA, now: () => now }).used(), 4);
});
