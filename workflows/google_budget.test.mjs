import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGoogleBudget, googleMeteredFetch, GoogleBudgetExceeded } from './lib/google_budget.mjs';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gb-')), 'g.json');

test('google budget: hard cap of 200 per 24 h cannot be raised', () => {
  assert.throws(() => createGoogleBudget({ file: tmp(), limit: 201 }), /hard cap/);
});

test('google budget: counts before sending, stops at the limit, never stores key or URL', async () => {
  const file = tmp();
  const budget = createGoogleBudget({ file, limit: 2 });
  let sent = 0;
  const f = googleMeteredFetch(budget, async () => { sent += 1; return { ok: true }; });
  const url = 'https://places.googleapis.com/v1/places:searchText';
  await f(url, { method: 'POST', headers: { 'X-Goog-Api-Key': 'SECRET' }, body: JSON.stringify({ textQuery: 'Test Resort' }) });
  await f(url, { method: 'POST', body: JSON.stringify({ textQuery: 'Other' }) });
  await assert.rejects(() => f(url, { method: 'POST', body: '{}' }), GoogleBudgetExceeded);
  assert.equal(sent, 2);
  assert.ok(!fs.readFileSync(file, 'utf8').includes('SECRET'));
});

test('google budget: calls older than 24 h do not count; other hosts are not metered', async () => {
  const file = tmp();
  let t = Date.parse('2026-12-08T10:00:00Z');
  const budget = createGoogleBudget({ file, limit: 1, now: () => t });
  budget.spend();
  t += 25 * 3600 * 1000;
  assert.equal(budget.remaining(), 1);
  let sent = 0;
  await googleMeteredFetch(budget, async () => { sent += 1; })('https://example.com/x');
  assert.equal(sent, 1);
  assert.equal(budget.used(), 0);
});

test('google budget: unreadable ledger fails closed', () => {
  const file = tmp();
  fs.writeFileSync(file, '{broken');
  assert.throws(() => createGoogleBudget({ file }).spend(), GoogleBudgetExceeded);
});
