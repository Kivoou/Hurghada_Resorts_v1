#!/usr/bin/env node
/**
 * One-resort Tripadvisor test: send the real requests for ONE resort, print everything the API
 * returns (complete raw JSON of every response) plus our match decision. Read-only for the dataset:
 * it never writes ratings.json or the built data. The raw output is saved to workflows/ta_probe/<id>.json
 * (git-ignored: it is Tripadvisor content, kept for inspection only).
 *
 *   TRIPADVISOR_API_KEY=… node workflows/probe_tripadvisor.mjs hrg-001     # Terra search = 1 call (2 if the hit has no rating)
 *   node workflows/probe_tripadvisor.mjs hrg-001 --dry-run                  # plan only, nothing sent
 *
 * Every call is counted in the weekly budget (workflows/lib/ta_budget.mjs, hard cap 300 per 7 days).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchTripadvisor } from './fetch_ratings.mjs';
import { createBudget, meteredFetch, describeBudget, BudgetExceeded } from './lib/ta_budget.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The URL as logged. Terra sends the key in a header (never logged); a legacy ?key= is masked anyway. */
export const redact = (url) => url.replace(/([?&]key=)[^&]*/, '$1***');

/**
 * Run the probe. Returns { decision, error, calls[] } where calls hold the redacted request, the
 * HTTP status and the complete parsed response body. Throws BudgetExceeded BEFORE any request if
 * the planned calls do not fit the remaining budget.
 */
export async function probe({ resort, apiKey, budget, fetchImpl = fetch }) {
  const planned = 2; // worst case: search + details
  if (planned > budget.remaining()) {
    throw new BudgetExceeded(`probe needs up to ${planned} calls but only ${budget.remaining()} are left this week`);
  }
  const calls = [];
  const metered = meteredFetch(budget, fetchImpl);
  const recording = async (url, init) => {
    const res = await metered(url, init); // counts first; throws if the budget is gone
    let body = null;
    try { body = await (res.clone ? res.clone() : res).json(); } catch { /* not JSON */ }
    // headers are kept too (rate-limit / quota information, if Tripadvisor sends any)
    const headers = res.headers?.entries ? Object.fromEntries([...res.headers.entries()]) : {};
    calls.push({ request: redact(url), status: res.status, headers, body });
    return res;
  };

  let decision = null;
  let error = null;
  try { decision = await fetchTripadvisor(resort, { apiKey, fetchImpl: recording }); } catch (e) {
    if (e.code === 'BUDGET') throw e;
    error = e.message;
  }

  return { decision, error, calls };
}

/** Every field path in an object with its type, e.g. "traveler_ratings.overall.rating: number" (arrays: first element, as "[]"). */
export function fieldInventory(value, prefix = '', out = {}) {
  if (Array.isArray(value)) {
    out[prefix || '(root)'] = `array(${value.length})`;
    if (value.length) fieldInventory(value[0], `${prefix}[]`, out);
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) fieldInventory(v, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix] = value === null ? 'null' : typeof value;
  return out;
}

/** "Known Tripadvisor page" the owner's lookup brief lists for a resort, if any (a cross-check, not a source). */
function knownPageId(id) {
  const file = path.join(ROOT, 'docs/archive/RATINGS_LOOKUP_BRIEF.md');
  if (!fs.existsSync(file)) return null;
  const row = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(`| ${id} |`));
  return row?.match(/Hotel_Review-d(\d+)/)?.[1] ?? null;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const id = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');
  if (!/^hrg-\d{3}$/.test(id ?? '')) { console.error('usage: node workflows/probe_tripadvisor.mjs hrg-001 [--dry-run]'); process.exit(2); }
  const resort = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/resorts_master.json'), 'utf8')).find((r) => r.id === id);
  if (!resort) { console.error(`unknown resort ${id}`); process.exit(2); }

  const budget = createBudget();
  const planned = 2;
  console.log(`Resort: ${resort.id} ${resort.name} (${resort.zone}) @ ${resort.geo.lat},${resort.geo.lng}`);
  console.log(`Budget before: ${describeBudget(budget)} · this probe sends 1 call (search), at most ${planned} (plus details if the hit lacks a rating)`);
  const apiKey = process.env.TRIPADVISOR_API_KEY?.trim();
  if (dryRun) { console.log('Dry run: nothing sent.'); process.exit(0); }
  if (!apiKey) { console.error('✗ TRIPADVISOR_API_KEY is not set: nothing sent.'); process.exit(2); }
  if (planned > budget.remaining()) { console.error(`✗ Not enough budget left (${budget.remaining()}). Nothing sent.`); process.exit(3); }

  let result;
  try { result = await probe({ resort, apiKey, budget }); } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(e.code === 'BUDGET' ? 3 : 1);
  }
  for (const [i, c] of result.calls.entries()) {
    console.log(`\n── call ${i + 1}: GET ${c.request}  → HTTP ${c.status}${c.error ? ` (${c.error})` : ''}`);
    console.log(`-- response headers: ${JSON.stringify(c.headers)}`);
    console.log(JSON.stringify(c.body, null, 2));
  }
  const firstHit = result.calls[0]?.body?.data?.[0]?.location;
  if (firstHit) {
    console.log('\n── FIELD INVENTORY of the first search hit (what the API delivers per hotel)');
    for (const [path_, type] of Object.entries(fieldInventory(firstHit))) console.log(`  ${path_}: ${type}`);
  }
  const d = result.decision;
  console.log('\n── our decision');
  if (result.error) console.log(`  ERROR: ${result.error}`);
  else if (!d) console.log('  no result: the search returned nothing');
  else if (d.rejected) console.log(`  REJECTED (kept as a miss, never scored): ${d.rejected}`);
  else {
    console.log(`  ACCEPTED: ${d.rating}/5 · ${d.count} reviews · "${d.matched_name}" · ${d.distance_m} m from the OSM point · location_id ${d.location_id}`);
    const hit = result.calls.at(-1)?.body;
    const loc = hit?.data?.map((h) => h.location).find((l) => String(l.id) === d.location_id) ?? hit;
    console.log(`  rating exactly as the API gave it: ${JSON.stringify(loc?.traveler_ratings?.overall)}`);
  }
  const known = knownPageId(id);
  if (known && d?.location_id) console.log(`  cross-check with the lookup brief: page d${known} ${String(known) === String(d.location_id) ? 'MATCHES' : 'DIFFERS from the accepted listing'}`);
  else if (known) console.log(`  lookup brief lists page d${known} for this resort`);

  const dir = path.join(ROOT, 'workflows/ta_probe');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${id}.json`);
  fs.writeFileSync(out, `${JSON.stringify({ resort: { id, name: resort.name, geo: resort.geo }, at: new Date().toISOString(), decision: d, error: result.error, field_inventory: firstHit ? fieldInventory(firstHit) : null, calls: result.calls }, null, 2)}\n`);
  console.log(`\nSaved raw output → ${path.relative(ROOT, out)} (git-ignored)`);
  console.log(`Budget after: ${describeBudget(budget)}. Commit workflows/ta_usage.json.`);
  console.log('Dataset untouched: workflows/ratings.json was not written.');
}
