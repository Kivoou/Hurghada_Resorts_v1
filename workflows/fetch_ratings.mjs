#!/usr/bin/env node
/**
 * Fetch real platform ratings into workflows/ratings.json, then run build_data.mjs.
 *
 *   GOOGLE_PLACES_API_KEY=… TRIPADVISOR_API_KEY=… node workflows/fetch_ratings.mjs [--only=google|ta] [--limit=N] [--recheck=all|ids] [--dry-run]
 *
 * - Google: Places API (New) Text Search, biased to the resort's OSM position.
 * - Tripadvisor: Terra API (terra.tripadvisor.com, key in the X-API-Key header): name search in Egypt, hotels only.
 *   The legacy Content API (api.content.tripadvisor.com, ?key=) is deprecated and not used.
 * - HolidayCheck has no public API → enter values in workflows/holidaycheck_manual.json.
 * A match is accepted only if the name matches AND it lies close to the OSM point, so a
 * same-named hotel elsewhere (or a neighbour 200 m away) is never attached to the wrong resort.
 * Rejected / unmatched resorts are recorded as `<provider>_miss` with the reason, for manual review.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { namesEquivalent, sharesDistinctiveWord } from './lib/names.mjs';
import { createBudget, meteredFetch, describeBudget } from './lib/ta_budget.mjs';
import { createGoogleBudget, googleMeteredFetch, describeGoogleBudget } from './lib/google_budget.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Resorts come from the rule-based selection; ratings are keyed by OSM element (stable across rebuilds).
const RESORTS_PATH = path.join(ROOT, 'src/data/resorts_master.json');
const RATINGS_PATH = path.join(ROOT, 'workflows/ratings.json');
// Researched alternative names (renames, spelling variants) used as extra Tripadvisor search queries: { "hrg-006": { names: [...], note } }
const ALIASES_PATH = path.join(ROOT, 'workflows/ta_aliases.json');

export const MAX_MATCH_METRES = 3000; // Tripadvisor: same name; TA's pin can sit far from the OSM centre of a big site
export const TA_WEAK_MATCH_METRES = 300; // Tripadvisor: weak name evidence (shared distinctive word)
export const GOOGLE_MAX_MATCH_METRES = 300; // Google: weak name evidence (shared distinctive word)
export const GOOGLE_STRONG_MATCH_METRES = 600; // Google: same name; big sites have a centre far from Google's pin
const LODGING_TYPES = new Set(['lodging', 'hotel', 'resort_hotel']);
const REQUEST_GAP_MS = 250;

/** Great-circle distance in metres. */
export function haversineMetres(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

async function getJson(fetchImpl, url, init) {
  const res = await fetchImpl(url, init);
  if (!res.ok) {
    // Include the API's own explanation (never the URL query, which can hold a key).
    let detail = '';
    try {
      const body = await res.json();
      // Google: {error:{message}} · Terra (problem+json): {detail|message|title} · legacy gateway: {Message}
      detail = body?.error?.message ?? body?.error?.status ?? body?.detail ?? body?.message ?? body?.title ?? body?.Message ?? '';
    } catch { /* body not JSON */ }
    throw new Error(`HTTP ${res.status} for ${new URL(url).host}${new URL(url).pathname}${detail ? `: ${String(detail).slice(0, 200)}` : ''}`);
  }
  return res.json();
}

/**
 * A Google place is accepted only if it is a lodging, has a rating, and either
 *  - has the same name as ours (any spelling/filler differences) within 600 m, or
 *  - shares a distinctive name word within 300 m.
 * (A "spa and beauty" salon with the hotel's name is not the hotel.)
 */
export function acceptGoogleMatch(resort, place, distanceM) {
  if (typeof place.rating !== 'number') return false;
  if (Array.isArray(place.types) && !place.types.some((t) => LODGING_TYPES.has(t))) return false;
  const name = place.displayName?.text ?? '';
  const names = [resort.name, ...(resort.aliases ?? [])]; // researched renames / spellings (workflows/ta_aliases.json)
  if (names.some((n) => namesEquivalent(n, name))) return distanceM <= GOOGLE_STRONG_MATCH_METRES;
  return distanceM <= GOOGLE_MAX_MATCH_METRES && names.some((n) => sharesDistinctiveWord(n, name));
}

/** Google Places API (New): best text-search hit that passes the match rule, or null (with the rejected candidate). */
export async function fetchGoogle(resort, { apiKey, fetchImpl = fetch }) {
  const body = {
    textQuery: `${resort.name}, Red Sea, Egypt`,
    maxResultCount: 5,
    locationBias: { circle: { center: { latitude: resort.geo.lat, longitude: resort.geo.lng }, radius: 2000 } },
  };
  const data = await getJson(fetchImpl, 'https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.websiteUri,places.googleMapsUri,places.types',
    },
    body: JSON.stringify(body),
  });
  const ranked = (data.places ?? [])
    .map((p) => ({ p, d: haversineMetres(resort.geo, { lat: p.location?.latitude, lng: p.location?.longitude }) }))
    .sort((a, b) => a.d - b.d);
  const hit = ranked.find(({ p, d }) => acceptGoogleMatch(resort, p, d));
  if (!hit) {
    const nearest = ranked[0];
    return nearest ? { rejected: `"${nearest.p.displayName?.text}" at ${Math.round(nearest.d)} m` } : null;
  }
  return {
    rating: hit.p.rating,
    count: hit.p.userRatingCount ?? 0,
    matched_name: hit.p.displayName?.text ?? null,
    distance_m: Math.round(hit.d),
    place_id: hit.p.id,
    website: hit.p.websiteUri ?? null,
    maps_url: hit.p.googleMapsUri ?? null,
    fetched_at: new Date().toISOString(),
  };
}

/**
 * A Tripadvisor listing is accepted only if its name matches ours and it is close enough:
 *  - same name (any spelling/filler differences): up to MAX_MATCH_METRES, or
 *  - a shared distinctive name word: up to TA_WEAK_MATCH_METRES.
 * Distance never decides alone: resorts sit 200–300 m apart, so "nearest hotel" is often a neighbour.
 */
export function acceptTripadvisorMatch(resort, name, distanceM) {
  if (!name || !Number.isFinite(distanceM)) return false;
  if (namesEquivalent(resort.name, name)) return distanceM <= MAX_MATCH_METRES;
  return distanceM <= TA_WEAK_MATCH_METRES && sharesDistinctiveWord(resort.name, name);
}

/**
 * Everything Tripadvisor returned for the hotel EXCEPT the per-language review counts
 * (traveler_ratings.language_counts), which the owner chose not to keep: address, contact, links,
 * photo count, coordinates, description(s), overall rating + icon, verdict breakdown, sub-ratings, ...
 */
export function tripadvisorProfile(loc) {
  const profile = structuredClone(loc);
  if (profile.traveler_ratings) delete profile.traveler_ratings.language_counts;
  return profile;
}

export const TERRA_BASE = 'https://terra.tripadvisor.com/api';
/** Terra Location object: the display name is the entry of names[] marked primary (there is no top-level name). */
const terraName = (loc) => loc?.names?.find((n) => n.primary)?.value ?? loc?.names?.[0]?.value ?? '';
const terraRating = (loc) => {
  const o = loc?.traveler_ratings?.overall;
  return Number.isFinite(Number(o?.rating)) && o?.rating != null ? { rating: Number(o.rating), count: Number.parseInt(o.count ?? 0, 10) || 0 } : null;
};

/**
 * Tripadvisor Terra API: search hotels by name in Egypt, take the best NAME match whose own
 * coordinates are close enough, and read rating + review count from it. Search results carry the
 * full Location object, so this normally costs ONE call; if the accepted hit has no rating a
 * second call (Location Details) is made. Returns a result, `{ rejected }` (kept for review) or null.
 */
/**
 * Tripadvisor often holds several listings for one hotel (old/duplicate/renamed pages). Prefer, in order:
 * open over closed, a listing that HAS a rating, a stronger name match, then the most reviews, then the nearest.
 */
const pickBest = (scored) => {
  const reviews = (c) => terraRating(c.loc)?.count ?? 0;
  return scored.filter((c) => c.ok).sort((a, b) =>
    (a.loc.status?.value === 'CLOSED') - (b.loc.status?.value === 'CLOSED')
    || (!terraRating(a.loc)) - (!terraRating(b.loc))
    || a.strength - b.strength
    || reviews(b) - reviews(a)
    || a.distanceM - b.distanceM)[0];
};

export async function fetchTripadvisor(resort, { apiKey, fetchImpl = fetch }) {
  const headers = { 'X-API-Key': apiKey, accept: 'application/json' };
  // Names this hotel is known by: its own, plus researched aliases (renamed hotels, spelling variants).
  // A resort with aliases is searched by those instead of its own name (its own name already found nothing);
  // the first query that yields an acceptable listing wins, each query costs one call.
  const names = [resort.name, ...(resort.aliases ?? [])];
  const queries = resort.aliases?.length ? resort.aliases : [resort.name];
  let hits = [];
  let scored = [];
  let best;
  if (resort.location_id) { // a Tripadvisor id found by research: read that listing directly (one details call), still distance-checked
    const loc = await getJson(fetchImpl, `${TERRA_BASE}/locations/${resort.location_id}?version=1`, { headers });
    const lat = Number(loc.coordinates?.latitude);
    const lng = Number(loc.coordinates?.longitude);
    const distanceM = Number.isFinite(lat) && Number.isFinite(lng) ? haversineMetres(resort.geo, { lat, lng }) : NaN;
    const name = terraName(loc);
    hits = [loc];
    scored = [{ loc, name, distanceM, strength: 0, ok: Number.isFinite(distanceM) && distanceM <= MAX_MATCH_METRES }];
    best = pickBest(scored);
  }
  for (const query of best ? [] : queries) {
    const params = new URLSearchParams({ query, search_type: 'NAME', country_code: 'EG', category: 'HOTEL', size: '20', version: '1' });
    const search = await getJson(fetchImpl, `${TERRA_BASE}/locations/search?${params}`, { headers });
    const queryHits = (search.data ?? []).map((h) => h.location).filter(Boolean);
    if (!queryHits.length) continue;
    hits = queryHits;
    scored = queryHits.map((loc) => {
      const name = terraName(loc);
      const lat = Number(loc.coordinates?.latitude);
      const lng = Number(loc.coordinates?.longitude);
      const distanceM = loc.coordinates && Number.isFinite(lat) && Number.isFinite(lng) ? haversineMetres(resort.geo, { lat, lng }) : NaN;
      // Tripadvisor keeps former/alternative names in names[] (e.g. "lti pyramisa beach hotel" on the listing now called
      // "V Grand Sahl Hasheesh"): match against all of them, not only the primary name.
      const locNames = [...new Set([name, ...(loc.names ?? []).map((n) => n.value).filter(Boolean)])];
      const strength = Math.min(...names.flatMap((n) => locNames.map((l) => (namesEquivalent(n, l) ? 0 : sharesDistinctiveWord(n, l) ? 1 : 2))));
      const ok = names.some((n) => locNames.some((l) => acceptTripadvisorMatch({ name: n }, l, distanceM)));
      return { loc, name, distanceM, strength, ok };
    });
    best = pickBest(scored);
    if (best) break;
  }
  if (!hits.length) return null;
  if (!best) {
    const near = scored.filter((c) => c.strength < 2).sort((a, b) => (a.distanceM || 1e9) - (b.distanceM || 1e9))[0];
    return { rejected: near
      ? `"${near.name}" at ${Number.isFinite(near.distanceM) ? Math.round(near.distanceM) : '?'} m`
      : `no similar name among ${hits.length} results (first: "${scored[0].name}")` };
  }

  let loc = best.loc;
  if (!terraRating(loc)) { // search hit without a rating: ask for the details (second call)
    loc = await getJson(fetchImpl, `${TERRA_BASE}/locations/${best.loc.id}?version=1`, { headers });
  }
  const status = loc.status?.value ?? best.loc.status?.value ?? null;
  if (status === 'CLOSED') return { rejected: `"${best.name}": permanently closed on Tripadvisor` };
  const r = terraRating(loc);
  if (!r) return { rejected: `"${best.name}": no rating published` };
  return {
    rating: r.rating,
    count: r.count,
    matched_name: best.name,
    distance_m: Math.round(best.distanceM),
    location_id: String(best.loc.id),
    url: loc.urls?.tripadvisor?.main ?? null, // confirmed by the first real response: the hotel's Tripadvisor page
    status,
    profile: tripadvisorProfile(loc),
    fetched_at: new Date().toISOString(),
  };
}

const PROVIDERS = {
  google: { env: 'GOOGLE_PLACES_API_KEY', envAlt: 'GOOGLE_MAPS_API_KEY', fetch: fetchGoogle }, // the same key works for Places; either variable name is read
  ta: { env: 'TRIPADVISOR_API_KEY', fetch: fetchTripadvisor },
};

/** Plain-English comment for a resort that is NOT used, derived from the machine-readable reason and the platform. */
export function explainMiss(reason, provider = 'ta') {
  const r = String(reason ?? '');
  let m;
  if (provider === 'google') {
    if ((m = r.match(/^same place as (hrg-\d+)$/))) return `Google's place was already given to ${m[1]}, which is closer to it; one place is never used for two resorts.`;
    if ((m = r.match(/^rejected "(.+)" at (\d+) m$/))) {
      return `Google's nearest result "${m[1]}" is ${m[2]} m from our map point but fails the match rule (same name within ${GOOGLE_STRONG_MATCH_METRES} m, or a shared distinctive word within ${GOOGLE_MAX_MATCH_METRES} m; rated hotels only), so it is not used.`;
    }
    if (r === 'no result nearby') return 'Google returned no place for this name near our map point.';
    return `Not used: ${r}`;
  }
  if (r === 'no result nearby') return 'Tripadvisor returned no hotel for this name in Egypt (not listed, listed under another name, or outside the API package).';
  if ((m = r.match(/^same place as (hrg-\d+)$/))) return `Tripadvisor's listing was already given to ${m[1]}, which is closer to it; one listing is never used for two resorts.`;
  if ((m = r.match(/^rejected "(.+)" at (\d+) m$/))) {
    const [, name, d] = [null, m[1], Number(m[2])];
    if (d > 100_000) return `Tripadvisor has "${name}", but its coordinates are ${Math.round(d / 1000)} km from the resort (almost certainly wrong), so it is not used.`;
    if (d > MAX_MATCH_METRES) return `Tripadvisor has "${name}", but it is ${d} m from our map point (limit ${MAX_MATCH_METRES} m), so it is not used.`;
    return `Tripadvisor's closest match "${name}" is ${d} m away and its name only partly matches ours (a partial name must be within ${TA_WEAK_MATCH_METRES} m), so it is not used.`;
  }
  if ((m = r.match(/^rejected no similar name among (\d+) results \(first: "(.*)"\)$/))) return `Tripadvisor returned ${m[1]} hotel(s) but none with a similar name (first: "${m[2]}"), so nothing is used.`;
  if ((m = r.match(/^rejected "(.+)": permanently closed on Tripadvisor$/))) return `Tripadvisor lists "${m[1]}" as permanently closed, so it is not used.`;
  if ((m = r.match(/^rejected "(.+)": no rating published$/))) return `Tripadvisor has "${m[1]}" but no rating for it yet, so there is nothing to use.`;
  return `Not used: ${r}`;
}

const forcedFilter = (recheck) => (recheck === 'all' ? () => true : ((ids) => (r) => ids.has(r.id))(new Set(recheck)));

/**
 * Worst-case Tripadvisor calls a run would send: 2 per resort that would actually be asked
 * (search + details). Saved results and saved "no match" entries are skipped unless re-checked.
 */
export function plannedTaCalls({ seed, existing = {}, limit, recheck = [] }) {
  const forced = forcedFilter(recheck);
  const asked = seed.slice(0, limit ?? seed.length).filter((r) => forced(r) || !(existing[r.id]?.ta || existing[r.id]?.ta_miss));
  const calls = asked.reduce((n, r) => n + (r.aliases?.length || 1) + 1, 0); // every query + one details call
  return { resorts: asked.length, calls };
}

/**
 * Fetch ratings for every resort and provider that has a key.
 *
 * SAVED RESULTS ARE NOT FETCHED AGAIN. A resort that already has a result (or a recorded
 * "no match") for a provider is skipped, so a normal run only spends API calls on resorts
 * never checked. Only `recheck` forces a new request: 'all' or a list of resort ids.
 * Results are keyed by the pinned resort id (stable even if OSM redraws the site).
 * Existing entries are kept when a request fails.
 */
export async function fetchAll({ seed, existing = {}, keys, only, limit, recheck = [], fetchImpl = fetch, log = console.log, gapMs = REQUEST_GAP_MS }) {
  const ratings = structuredClone(existing);
  const forced = forcedFilter(recheck);
  // one listing belongs to one resort: google place_id / tripadvisor location_id → the resort that owns it
  const claimKey = { google: (x) => x?.place_id, ta: (x) => x?.location_id };
  const claimed = { google: new Map(), ta: new Map() };
  for (const r of seed) {
    for (const name of Object.keys(claimKey)) {
      const saved = ratings[r.id]?.[name];
      const key = claimKey[name](saved);
      if (key) claimed[name].set(key, { id: r.id, name: r.name, distance: saved.distance_m ?? 0 });
    }
  }
  const providers = Object.entries(PROVIDERS).filter(([name]) => (!only || only === name) && keys[name]);
  const summary = Object.fromEntries(providers.map(([name]) => [name, { matched: 0, unmatched: 0, failed: 0, skipped: 0 }]));
  const markMiss = (resort, name, reason) => {
    const entry = { ...ratings[resort.id], [`${name}_miss`]: { at: new Date().toISOString(), reason, comment: explainMiss(reason, name) } };
    delete entry[name];
    ratings[resort.id] = entry;
  };

  let stopped = false; // the Tripadvisor call budget ran out: stop everything, keep what we have
  outer: for (const resort of seed.slice(0, limit ?? seed.length)) {
    for (const [name, provider] of providers) {
      const saved = ratings[resort.id];
      const isForced = forced(resort);
      if (!isForced && (saved?.[name] || saved?.[`${name}_miss`])) { summary[name].skipped += 1; continue; }
      const owners = claimed[name];
      if (isForced) for (const [listingId, c] of owners) if (c.id === resort.id) owners.delete(listingId);
      try {
        const result = await provider.fetch(resort, { apiKey: keys[name], fetchImpl });
        const listingId = claimKey[name](result);
        if (result?.rejected) {
          summary[name].unmatched += 1;
          markMiss(resort, name, `rejected ${result.rejected}`);
          log(`  ⚠ ${name.padEnd(6)} ${resort.id} ${resort.name}: rejected ${result.rejected} (name/distance rule)`);
        } else if (result && owners.has(listingId) && owners.get(listingId).distance <= result.distance_m) {
          summary[name].unmatched += 1;
          markMiss(resort, name, `same place as ${owners.get(listingId).id}`);
          log(`  ⚠ ${name.padEnd(6)} ${resort.id} ${resort.name}: same ${name} listing as ${owners.get(listingId).id} (closer there), not used`);
        } else if (result) {
          if (owners.has(listingId)) {
            const prev = owners.get(listingId);
            markMiss({ id: prev.id }, name, `same place as ${resort.id}`);
            summary[name].matched -= 1;
            summary[name].unmatched += 1;
            log(`  ⚠ ${name.padEnd(6)} ${prev.id} ${prev.name}: same ${name} listing as ${resort.id} (closer there), removed`);
          }
          owners.set(listingId, { id: resort.id, name: resort.name, distance: result.distance_m });
          const entry = { ...ratings[resort.id], [name]: result };
          delete entry[`${name}_miss`];
          ratings[resort.id] = entry;
          summary[name].matched += 1;
          log(`  ✓ ${name.padEnd(6)} ${resort.id} ${resort.name} → ${result.rating} (${result.count}) "${result.matched_name}" ${result.distance_m} m`);
        } else {
          summary[name].unmatched += 1;
          markMiss(resort, name, 'no result nearby');
          log(`  · ${name.padEnd(6)} ${resort.id} ${resort.name}: nothing found nearby`);
        }
      } catch (error) {
        if (error.code === 'BUDGET') {
          stopped = true;
          log(`  ■ STOPPED at ${resort.id}: ${error.message}`);
          break outer;
        }
        summary[name].failed += 1;
        log(`  ✗ ${name.padEnd(6)} ${resort.id} ${resort.name}: ${error.message}`);
      }
      if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
    }
  }
  return { ratings, summary, stopped };
}

// ------------------------------------------------------------------- CLI
const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}`))?.split('=')[1];
  const dryRun = process.argv.includes('--dry-run');
  const only = (arg('only') ?? process.env.ONLY ?? '').trim() || undefined; // workflow input "only": google | ta | empty = all
  if (only && !PROVIDERS[only]) { console.error(`--only must be one of: ${Object.keys(PROVIDERS).join(', ')} (got "${only}")`); process.exit(2); }
  const limit = arg('limit') ? Number(arg('limit')) : undefined;
  // Re-check only on explicit request: --recheck=all | --recheck=hrg-012,hrg-019 (or env RECHECK)
  const recheckRaw = (arg('recheck') ?? process.env.RECHECK ?? '').trim();
  const recheck = recheckRaw === 'all' ? 'all' : recheckRaw.split(/[,\s]+/).filter(Boolean);
  // trim: a secret pasted with a trailing newline/space is a common cause of "API key not valid"
  const keys = Object.fromEntries(Object.entries(PROVIDERS).map(([n, p]) => [n, (process.env[p.env] ?? process.env[p.envAlt])?.trim()]));
  const aliases = fs.existsSync(ALIASES_PATH) ? JSON.parse(fs.readFileSync(ALIASES_PATH, 'utf8')) : {};
  const seed = JSON.parse(fs.readFileSync(RESORTS_PATH, 'utf8')).map((r) => (aliases[r.id]?.names?.length ? { ...r, aliases: aliases[r.id].names, location_id: aliases[r.id].location_id } : r));
  const existing = fs.existsSync(RATINGS_PATH) ? JSON.parse(fs.readFileSync(RATINGS_PATH, 'utf8')) : {};

  const active = Object.entries(PROVIDERS).filter(([n]) => (!only || only === n) && keys[n]).map(([n]) => n);
  console.log(`Resorts: ${limit ?? seed.length} · providers with keys: ${active.join(', ') || 'none'}`);
  for (const [n, p] of Object.entries(PROVIDERS)) if (!keys[n]) console.log(`  (skip ${n}: set ${p.env})`);

  // Tripadvisor is paid beyond the free tier: show the worst case, and refuse a run that would not fit the weekly budget.
  const budget = createBudget();
  let taPlan = null;
  if (!only || only === 'ta') {
    taPlan = plannedTaCalls({ seed, existing, limit, recheck });
    console.log(`Tripadvisor budget: ${describeBudget(budget)} · this run asks ${taPlan.resorts} resort(s) = at most ${taPlan.calls} calls`);
  }
  // Google is billed per request: at most 200 per rolling 24 h, one call per resort (no details call).
  const googleBudget = createGoogleBudget();
  let googlePlan = null;
  if (!only || only === 'google') {
    const forced = forcedFilter(recheck);
    const asked = seed.slice(0, limit ?? seed.length).filter((r) => forced(r) || !(existing[r.id]?.google || existing[r.id]?.google_miss));
    googlePlan = { resorts: asked.length, calls: asked.length };
    console.log(`Google budget: ${describeGoogleBudget(googleBudget)} · this run asks ${googlePlan.resorts} resort(s) = ${googlePlan.calls} calls`);
  }
  if (dryRun || !active.length) {
    console.log(dryRun ? 'Dry run: no requests sent.' : 'Nothing to do.');
    process.exit(0);
  }
  if (active.includes('ta') && taPlan.calls > budget.remaining()) {
    console.error(`✗ Refusing to start: worst case ${taPlan.calls} Tripadvisor calls, only ${budget.remaining()} left this week. Lower --limit (each resort costs up to 2 calls).`);
    process.exit(3);
  }

  if (active.includes('google') && googlePlan.calls > googleBudget.remaining()) {
    console.error(`✗ Refusing to start: ${googlePlan.calls} Google calls needed, only ${googleBudget.remaining()} left in 24 h. Lower --limit.`);
    process.exit(3);
  }
  const { ratings, summary, stopped } = await fetchAll({ seed, existing, keys, only, limit, recheck, fetchImpl: googleMeteredFetch(googleBudget, meteredFetch(budget)) });
  fs.writeFileSync(RATINGS_PATH, `${JSON.stringify(ratings, null, 2)}\n`);
  if (active.includes('ta')) console.log(`Tripadvisor budget after this run: ${describeBudget(budget)} (commit workflows/ta_usage.json together with ratings.json)`);
  if (active.includes('google')) console.log(`Google budget after this run: ${describeGoogleBudget(googleBudget)} (commit workflows/google_usage.json together with ratings.json)`);
  console.log('Summary:', JSON.stringify(summary));
  if (stopped) console.log('Run stopped early by the call budget; partial results were saved.');
  console.log(`Wrote ${path.relative(ROOT, RATINGS_PATH)}. Rebuilding data…`);
  await import('./build_data.mjs');
}
