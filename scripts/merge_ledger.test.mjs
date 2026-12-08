import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { unionLedgers, covers } from './merge_ledger.mjs';

const DRIVER = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'merge_ledger.mjs');
const call = (at, query) => ({ at, endpoint: '/locations/search', query });
const header = { limit: 300, window_days: 7 };

test('union keeps every call of both sides once, sorted, header preserved', () => {
  const a = { ...header, calls: [call('2026-12-08T10:00:00Z', 'A'), call('2026-12-08T11:00:00Z', 'B')] };
  const b = { ...header, calls: [call('2026-12-08T11:00:00Z', 'B'), call('2026-12-08T09:00:00Z', 'C')] };
  const m = unionLedgers(a, b);
  assert.deepEqual(Object.keys(m), ['limit', 'window_days', 'calls']);
  assert.deepEqual(m.calls.map((c) => c.query), ['C', 'A', 'B']);
  assert.ok(covers(m, a) && covers(m, b));
  assert.equal(covers(a, b), false);
});

test('git merge with the driver: concurrent calls from two branches are all kept, no conflict', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-merge-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const write = (calls) => fs.writeFileSync(path.join(dir, 'usage.json'), `${JSON.stringify({ ...header, calls }, null, 1)}\n`);
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 'test');
  git('config', 'merge.ledger.driver', `node ${DRIVER} %O %A %B`);
  fs.writeFileSync(path.join(dir, '.gitattributes'), 'usage.json merge=ledger\n');
  const base = [call('2026-12-08T08:00:00Z', 'base')];
  write(base); git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-qb', 'chat-a'); write([...base, call('2026-12-08T09:00:00Z', 'a')]); git('commit', '-qam', 'a');
  git('checkout', '-q', 'main'); write([...base, call('2026-12-08T09:30:00Z', 'b')]); git('commit', '-qam', 'b');
  git('merge', '-q', '--no-edit', 'chat-a'); // would conflict as text: both sides appended at the same place
  const merged = JSON.parse(fs.readFileSync(path.join(dir, 'usage.json'), 'utf8'));
  assert.deepEqual(merged.calls.map((c) => c.query), ['base', 'a', 'b']);
});

test('fails closed on a malformed ledger (git then reports a conflict)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-bad-'));
  const f = (n, body) => { const p = path.join(dir, n); fs.writeFileSync(p, body); return p; };
  const ok = f('ok.json', JSON.stringify({ ...header, calls: [] }));
  const bad = f('bad.json', JSON.stringify({ calls: [{ at: 'not a date' }] }));
  assert.throws(() => execFileSync('node', [DRIVER, ok, ok, bad], { stdio: 'pipe' }));
  assert.throws(() => execFileSync('node', [DRIVER, '--covers', ok, f('x.json', JSON.stringify({ calls: [call('2026-12-08T08:00:00Z', 'x')] }))], { stdio: 'pipe' }));
});
