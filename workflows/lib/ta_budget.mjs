/**
 * Hard call budget for the Tripadvisor Content API (paid beyond the free tier).
 *
 *   • At most TA_WEEKLY_LIMIT (300) calls in ANY rolling 7 days. A rolling window is stricter than a
 *     calendar week: if every 7-day window holds ≤ 300 calls, so does every calendar week.
 *   • Every request is written to the ledger (workflows/ta_usage.json) BEFORE it is sent, so a request
 *     that fails, times out or crashes the process still counts. Nothing is retried automatically.
 *   • The ledger never stores URLs, so the API key cannot leak into it.
 *   • Fails closed: an unreadable ledger stops the run instead of counting from zero.
 *
 * What it cannot see: calls made outside this repo's scripts (curl, other tools, a colleague's run, an
 * uncommitted ledger from another machine/CI run). The usage page of the Tripadvisor developer
 * account is the authoritative counter; commit ta_usage.json after every run.
 *
 *   node workflows/lib/ta_budget.mjs                 → print usage
 *   node workflows/lib/ta_budget.mjs --merge <file>  → fold another copy of the ledger into this one
 *
 * One copy, committed with the chat's work (ADR-0014: API calls run only in chats, never in Actions).
 * Two chats that both spent calls are merged by the git merge driver scripts/merge_ledger.mjs (union
 * of calls). Never overwrite one copy with another: that loses calls and lets a run believe more budget
 * is left than really is. `--merge` folds in any other copy by hand (also a union).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Terra is current; the legacy Content API host stays metered too, so no Tripadvisor request can escape the count.
export const TA_HOSTS = new Set(['terra.tripadvisor.com', 'api.content.tripadvisor.com']);
export const TA_WEEKLY_LIMIT = 300;
export const WINDOW_MS = 7 * 24 * 3600 * 1000;
export const LEDGER_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ta_usage.json');

export class BudgetExceeded extends Error {
  constructor(message) { super(message); this.name = 'BudgetExceeded'; this.code = 'BUDGET'; }
}

export function createBudget({ file = LEDGER_PATH, limit = TA_WEEKLY_LIMIT, now = () => Date.now() } = {}) {
  if (limit > TA_WEEKLY_LIMIT) throw new Error(`limit ${limit} is above the hard cap of ${TA_WEEKLY_LIMIT}`);

  const read = () => {
    if (!fs.existsSync(file)) return [];
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new BudgetExceeded(`${path.basename(file)} is unreadable: refusing to call the API (fix or restore the ledger)`); }
    if (!Array.isArray(data.calls) || data.calls.some((c) => !Number.isFinite(Date.parse(c?.at)))) throw new BudgetExceeded(`${path.basename(file)} is malformed: refusing to call the API`);
    return data.calls;
  };
  const inWindow = (calls) => calls.filter((c) => now() - Date.parse(c.at) < WINDOW_MS);
  const write = (calls) => {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify({ limit, window_days: 7, calls }, null, 1)}\n`);
    fs.renameSync(tmp, file); // atomic: a crash never leaves a half-written ledger
  };

  return {
    limit,
    used: () => inWindow(read()).length,
    remaining() { return Math.max(0, limit - this.used()); },
    /** When the oldest counted call leaves the window (null if nothing is counted). */
    freesUpAt() {
      const open = inWindow(read()).map((c) => Date.parse(c.at)).sort((a, b) => a - b);
      return open.length ? new Date(open[0] + WINDOW_MS).toISOString() : null;
    },
    /** Reserve one call. Throws BudgetExceeded (and sends nothing) when the window is full. */
    spend(entry = {}) {
      const calls = read();
      const used = inWindow(calls).length;
      if (used >= limit) {
        throw new BudgetExceeded(`Tripadvisor budget used up: ${used}/${limit} calls in the last 7 days; next call possible after ${this.freesUpAt()}`);
      }
      write([...calls, { at: new Date(now()).toISOString(), ...entry }]);
      return used + 1;
    },
  };
}

/**
 * Wrap a fetch so every Tripadvisor request is counted first. Other hosts pass through untouched.
 * Only the endpoint shape, the location id and the search text are recorded: never the URL, headers or key.
 */
export function meteredFetch(budget, fetchImpl = fetch) {
  return async (url, init) => {
    const u = new URL(url);
    if (!TA_HOSTS.has(u.host)) return fetchImpl(url, init);
    const rest = u.pathname.replace(/^\/api(\/v1\/location)?/, ''); // Terra: /locations/search, /locations/{id}
    const id = rest.match(/^\/locations\/(\d+)(?:\/|$)/)?.[1] ?? rest.match(/^\/(\d+)\//)?.[1];
    budget.spend({
      endpoint: id ? rest.replace(id, '{id}') : rest,
      ...(id ? { location_id: id } : { query: u.searchParams.get('query') ?? u.searchParams.get('searchQuery') }),
    });
    return fetchImpl(url, init);
  };
}

/** Identity of one recorded call: time plus what was asked. */
const callKey = (c) => JSON.stringify([c.at, c.endpoint ?? null, c.location_id ?? null, c.query ?? null]);

/**
 * Union of two ledgers' calls, sorted by time, duplicates removed. Never drops a call, so merging can
 * only make the budget stricter, never looser. Throws on a malformed ledger (fail closed).
 */
export function mergeLedgers(...ledgers) {
  const seen = new Map();
  for (const ledger of ledgers) {
    if (ledger == null) continue;
    if (!Array.isArray(ledger.calls) || ledger.calls.some((c) => !Number.isFinite(Date.parse(c?.at)))) {
      throw new BudgetExceeded('ledger to merge is malformed: refusing to continue');
    }
    for (const c of ledger.calls) seen.set(callKey(c), c);
  }
  const calls = [...seen.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { limit: TA_WEEKLY_LIMIT, window_days: 7, calls };
}

/** Merge the ledger at `otherFile` into `file` (atomic write). Returns the merged call count. */
export function mergeLedgerFiles(file, otherFile) {
  const load = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  let a, b;
  try { a = load(file); b = load(otherFile); } catch { throw new BudgetExceeded('a ledger is unreadable: refusing to merge'); }
  const merged = mergeLedgers(a, b);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(merged, null, 1)}\n`);
  fs.renameSync(tmp, file);
  return merged.calls.length;
}

/** One-line status for logs. */
export const describeBudget = (budget) => `${budget.used()}/${budget.limit} used in the last 7 days, ${budget.remaining()} left`;

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const i = process.argv.indexOf('--merge');
  if (i > 0) {
    const other = process.argv[i + 1];
    if (!other) { console.error('usage: node workflows/lib/ta_budget.mjs --merge <other-ledger.json>'); process.exit(2); }
    console.log(`ledgers merged: ${mergeLedgerFiles(LEDGER_PATH, path.resolve(other))} calls recorded in total`);
  }
  const b = createBudget();
  console.log(`Tripadvisor API calls: ${describeBudget(b)}${b.freesUpAt() ? ` · oldest call leaves the window at ${b.freesUpAt()}` : ''}`);
}
