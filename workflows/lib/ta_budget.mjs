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
 *   node workflows/lib/ta_budget.mjs        → print usage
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

/** One-line status for logs. */
export const describeBudget = (budget) => `${budget.used()}/${budget.limit} used in the last 7 days, ${budget.remaining()} left`;

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const b = createBudget();
  console.log(`Tripadvisor API calls: ${describeBudget(b)}${b.freesUpAt() ? ` · oldest call leaves the window at ${b.freesUpAt()}` : ''}`);
}
