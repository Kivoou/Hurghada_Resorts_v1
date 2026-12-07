// Offline tests for the Tripadvisor call budget and the one-resort probe (no key, no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBudget, meteredFetch, BudgetExceeded, TA_WEEKLY_LIMIT, WINDOW_MS } from './lib/ta_budget.mjs';
import { fetchAll, plannedTaCalls } from './fetch_ratings.mjs';
import { probe, redact } from './probe_tripadvisor.mjs';

const tmpLedger = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ta-ledger-')), 'ta_usage.json');
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const RESORT = { id: 'hrg-001', osm_ref: 'way/1', name: 'Test Resort', geo: { lat: 27.0, lng: 33.9 } };
const at = (m) => ({ latitude: String(27.0 + m / 111_195), longitude: '33.9' });
const TA = 'https://api.content.tripadvisor.com/api/v1/location';

/** Tripadvisor fake that records how many requests were really sent. */
const taFake = (nameOf = () => 'Test Resort') => {
  const sent = [];
  const fetchImpl = async (url) => {
    sent.push(url);
    if (url.includes('/search?')) return json({ data: [{ location_id: '42', name: nameOf(url), distance: '0.1' }] });
    return json({ name: nameOf(url), rating: '4.5', num_reviews: '100', ...at(50), web_url: 'https://ta.example/42' });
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
  const fetchImpl = async (url) => { sent.push(url); return json({}, url.includes('/42/') ? 500 : 200); };
  const f = meteredFetch(budget, fetchImpl);
  await f(`${TA}/search?key=SECRET123&searchQuery=Test+Resort&language=en`);
  await f(`${TA}/42/details?key=SECRET123&language=en`); // HTTP 500, still counted
  await f('https://places.googleapis.com/v1/places:searchText'); // not Tripadvisor
  assert.equal(budget.used(), 2);
  assert.equal(sent.length, 3);
  const ledger = fs.readFileSync(file, 'utf8');
  assert.ok(!ledger.includes('SECRET123') && !ledger.includes('key='));
  const [search, details] = JSON.parse(ledger).calls;
  assert.deepEqual([search.endpoint, search.query], ['/search', 'Test Resort']);
  assert.deepEqual([details.endpoint, details.location_id], ['/{id}/details', '42']);
});

test('meteredFetch: when the window is full nothing is sent', async () => {
  const budget = createBudget({ file: tmpLedger(), limit: 1 });
  const { fetchImpl, sent } = taFake();
  const f = meteredFetch(budget, fetchImpl);
  await f(`${TA}/search?key=k&searchQuery=x`);
  await assert.rejects(() => f(`${TA}/search?key=k&searchQuery=y`), BudgetExceeded);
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
  const budget = createBudget({ file: tmpLedger(), limit: 3 });
  const sent = [];
  let current = null; // the resort whose search was sent last
  const fetchImpl = async (url) => {
    sent.push(url);
    if (url.includes('/search?')) {
      current = decodeURIComponent(url.match(/searchQuery=([^&]*)/)[1].replace(/\+/g, ' '));
      return json({ data: [{ location_id: String(seed.findIndex((r) => r.name === current) + 1), name: current, distance: '0.1' }] });
    }
    return json({ name: current, rating: '4.4', num_reviews: '50', ...at(10) });
  };
  const { ratings, stopped } = await fetchAll({ seed, keys: { ta: 'k' }, gapMs: 0, log: () => {}, fetchImpl: meteredFetch(budget, fetchImpl) });
  assert.equal(stopped, true);
  assert.equal(sent.length, 3, 'exactly the budgeted number of requests reached the network');
  assert.equal(budget.used(), 3);
  assert.equal(ratings['hrg-001'].ta.rating, 4.4, 'the resort finished before the stop is kept');
  assert.equal(ratings['hrg-002'], undefined, 'the resort cut off mid-way gets no half result');
  assert.equal(ratings['hrg-003'], undefined, 'later resorts were never attempted');
});

test('probe: sends exactly 2 calls, returns the complete raw bodies, redacts the key', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const { fetchImpl, sent } = taFake();
  const r = await probe({ resort: RESORT, apiKey: 'SECRET123', budget, fetchImpl });
  assert.equal(sent.length, 2);
  assert.equal(budget.used(), 2);
  assert.equal(r.decision.location_id, '42');
  assert.equal(r.calls[1].body.web_url, 'https://ta.example/42', 'the full response is kept, not just the fields we use');
  assert.ok(r.calls.every((c) => !c.request.includes('SECRET123') && c.request.includes('key=***')));
  assert.equal(redact(`${TA}/search?searchQuery=x&key=ABC&language=en`), `${TA}/search?searchQuery=x&key=***&language=en`);
});

test('probe --extras: 4 calls (photos + reviews); refuses before sending anything if they do not fit', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const { fetchImpl, sent } = taFake();
  const r = await probe({ resort: RESORT, apiKey: 'k', budget, fetchImpl, extras: true });
  assert.equal(sent.length, 4);
  assert.deepEqual(r.calls.map((c) => c.request.match(/\/(search|details|photos|reviews)\?/)[1]), ['search', 'details', 'photos', 'reviews']);

  const tight = createBudget({ file: tmpLedger(), limit: 3 });
  const second = taFake();
  await assert.rejects(() => probe({ resort: RESORT, apiKey: 'k', budget: tight, fetchImpl: second.fetchImpl, extras: true }), BudgetExceeded);
  assert.equal(second.sent.length, 0, 'nothing was sent');
  assert.equal(tight.used(), 0);
});

test('probe: a rejected match is reported with its reason, and still costs only 2 calls', async () => {
  const budget = createBudget({ file: tmpLedger() });
  const fetchImpl = async (url) => (url.includes('/search?')
    ? json({ data: [{ location_id: '9', name: 'Test Resort', distance: '0.1' }] })
    : json({ name: 'Test Resort', rating: '4.0', num_reviews: '5', ...at(5000) }));
  const r = await probe({ resort: RESORT, apiKey: 'k', budget, fetchImpl });
  assert.match(r.decision.rejected, /Test Resort.* m/);
  assert.equal(budget.used(), 2);
});
