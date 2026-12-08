/**
 * Hard call budget for the Google Places API (billed per request).
 *
 *   • At most GOOGLE_DAILY_LIMIT (200) calls in ANY rolling 24 hours.
 *   • Every request is written to the ledger (workflows/google_usage.json) BEFORE it is sent, so a request
 *     that fails or times out still counts. Nothing is retried automatically.
 *   • The ledger stores only the endpoint and the search text, never the URL, headers or key.
 *   • Fails closed: an unreadable ledger stops the run.
 *
 *   node workflows/lib/google_budget.mjs        → print usage
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GOOGLE_HOSTS = new Set(['places.googleapis.com']);
export const GOOGLE_DAILY_LIMIT = 200;
export const GOOGLE_WINDOW_MS = 24 * 3600 * 1000;
export const GOOGLE_LEDGER_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../google_usage.json');

export class GoogleBudgetExceeded extends Error {
  constructor(message) { super(message); this.name = 'GoogleBudgetExceeded'; this.code = 'BUDGET'; }
}

export function createGoogleBudget({ file = GOOGLE_LEDGER_PATH, limit = GOOGLE_DAILY_LIMIT, now = () => Date.now() } = {}) {
  if (limit > GOOGLE_DAILY_LIMIT) throw new Error(`limit ${limit} is above the hard cap of ${GOOGLE_DAILY_LIMIT}`);
  const read = () => {
    if (!fs.existsSync(file)) return [];
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new GoogleBudgetExceeded(`${path.basename(file)} is unreadable: refusing to call the API`); }
    if (!Array.isArray(data.calls) || data.calls.some((c) => !Number.isFinite(Date.parse(c?.at)))) throw new GoogleBudgetExceeded(`${path.basename(file)} is malformed: refusing to call the API`);
    return data.calls;
  };
  const inWindow = (calls) => calls.filter((c) => now() - Date.parse(c.at) < GOOGLE_WINDOW_MS);
  const write = (calls) => {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify({ limit, window_hours: 24, calls }, null, 1)}\n`);
    fs.renameSync(tmp, file);
  };
  return {
    limit,
    used: () => inWindow(read()).length,
    remaining() { return Math.max(0, limit - this.used()); },
    spend(entry = {}) {
      const calls = read();
      const used = inWindow(calls).length;
      if (used >= limit) throw new GoogleBudgetExceeded(`Google budget used up: ${used}/${limit} calls in the last 24 hours`);
      write([...calls, { at: new Date(now()).toISOString(), ...entry }]);
      return used + 1;
    },
  };
}

/** Wrap a fetch so every Google Places request is counted first. Other hosts pass through untouched. */
export function googleMeteredFetch(budget, fetchImpl = fetch) {
  return async (url, init) => {
    const u = new URL(url);
    if (!GOOGLE_HOSTS.has(u.host)) return fetchImpl(url, init);
    let query = null;
    try { query = JSON.parse(init?.body ?? '{}').textQuery ?? null; } catch { /* not JSON */ }
    budget.spend({ endpoint: u.pathname, query });
    return fetchImpl(url, init);
  };
}

export const describeGoogleBudget = (b) => `${b.used()}/${b.limit} used in the last 24 hours, ${b.remaining()} left`;

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) console.log(`Google Places API calls: ${describeGoogleBudget(createGoogleBudget())}`);
