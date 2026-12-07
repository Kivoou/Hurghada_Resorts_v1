#!/usr/bin/env node
/**
 * Fetch real platform ratings into workflows/ratings.json, then run build_data.mjs.
 *
 *   GOOGLE_PLACES_API_KEY=… TRIPADVISOR_API_KEY=… node workflows/fetch_ratings.mjs [--only=google|ta] [--limit=N] [--dry-run]
 *
 * - Google: Places API (New) Text Search, biased to the resort's OSM position.
 * - Tripadvisor: Content API location search (lat/long) + location details.
 * - HolidayCheck has no public API → enter values in workflows/holidaycheck_manual.json.
 * A match is accepted only if it lies within MAX_MATCH_METRES of the OSM point,
 * so a same-named hotel elsewhere can never be attached to the wrong resort.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { namesEquivalent, sharesDistinctiveWord } from './lib/names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Resorts come from the rule-based selection; ratings are keyed by OSM element (stable across rebuilds).
const RESORTS_PATH = path.join(ROOT, 'src/data/resorts_master.json');
const RATINGS_PATH = path.join(ROOT, 'workflows/ratings.json');

export const MAX_MATCH_METRES = 1500; // Tripadvisor search radius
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
    try { const body = await res.json(); detail = body?.error?.message ?? body?.error?.status ?? ''; } catch { /* body not JSON */ }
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
  if (namesEquivalent(resort.name, name)) return distanceM <= GOOGLE_STRONG_MATCH_METRES;
  return distanceM <= GOOGLE_MAX_MATCH_METRES && sharesDistinctiveWord(resort.name, name);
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

/** Tripadvisor Content API: nearest hotel by name + lat/long, then its details. */
export async function fetchTripadvisor(resort, { apiKey, fetchImpl = fetch }) {
  const base = 'https://api.content.tripadvisor.com/api/v1/location';
  const params = new URLSearchParams({
    key: apiKey, searchQuery: resort.name, category: 'hotels',
    latLong: `${resort.geo.lat},${resort.geo.lng}`, radius: '2', radiusUnit: 'km', language: 'en',
  });
  const search = await getJson(fetchImpl, `${base}/search?${params}`, { headers: { accept: 'application/json' } });
  const candidate = (search.data ?? [])
    .map((loc) => ({ loc, d: Number(loc.distance) * 1609.34 })) // TA reports miles
    .filter(({ d }) => Number.isFinite(d) && d <= MAX_MATCH_METRES)
    .sort((a, b) => a.d - b.d)[0];
  if (!candidate) return null;

  const details = await getJson(
    fetchImpl,
    `${base}/${candidate.loc.location_id}/details?${new URLSearchParams({ key: apiKey, language: 'en' })}`,
    { headers: { accept: 'application/json' } },
  );
  const rating = Number(details.rating);
  if (!Number.isFinite(rating)) return null;
  return {
    rating,
    count: Number.parseInt(details.num_reviews ?? '0', 10),
    matched_name: details.name ?? candidate.loc.name,
    distance_m: Math.round(candidate.d),
    location_id: candidate.loc.location_id,
    fetched_at: new Date().toISOString(),
  };
}

const PROVIDERS = {
  google: { env: 'GOOGLE_PLACES_API_KEY', fetch: fetchGoogle },
  ta: { env: 'TRIPADVISOR_API_KEY', fetch: fetchTripadvisor },
};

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
  const forced = recheck === 'all' ? () => true : ((ids) => (r) => ids.has(r.id))(new Set(recheck));
  const claimed = new Map(); // google place_id → resort that owns it
  for (const r of seed) {
    const g = ratings[r.id]?.google;
    if (g?.place_id) claimed.set(g.place_id, { id: r.id, name: r.name, ref: r.id, distance: g.distance_m ?? 0 });
  }
  const providers = Object.entries(PROVIDERS).filter(([name]) => (!only || only === name) && keys[name]);
  const summary = Object.fromEntries(providers.map(([name]) => [name, { matched: 0, unmatched: 0, failed: 0, skipped: 0 }]));
  const markMiss = (resort, name, reason) => {
    const entry = { ...ratings[resort.id], [`${name}_miss`]: { at: new Date().toISOString(), reason } };
    delete entry[name];
    ratings[resort.id] = entry;
  };

  for (const resort of seed.slice(0, limit ?? seed.length)) {
    for (const [name, provider] of providers) {
      const saved = ratings[resort.id];
      const isForced = forced(resort);
      if (!isForced && (saved?.[name] || saved?.[`${name}_miss`])) { summary[name].skipped += 1; continue; }
      if (isForced) for (const [placeId, c] of claimed) if (c.id === resort.id) claimed.delete(placeId);
      try {
        const result = await provider.fetch(resort, { apiKey: keys[name], fetchImpl });
        if (result?.rejected) {
          summary[name].unmatched += 1;
          markMiss(resort, name, `rejected ${result.rejected}`);
          log(`  ⚠ ${name.padEnd(6)} ${resort.id} ${resort.name}: rejected ${result.rejected} (distance/name rule)`);
        } else if (result && claimed.has(result.place_id) && claimed.get(result.place_id).distance <= result.distance_m) {
          summary[name].unmatched += 1;
          markMiss(resort, name, `same place as ${claimed.get(result.place_id).id}`);
          log(`  ⚠ ${name.padEnd(6)} ${resort.id} ${resort.name}: same Google place as ${claimed.get(result.place_id).id} (closer there), not used`);
        } else if (result) {
          if (claimed.has(result.place_id)) {
            const prev = claimed.get(result.place_id);
            markMiss({ id: prev.id }, name, `same place as ${resort.id}`);
            summary[name].matched -= 1;
            summary[name].unmatched += 1;
            log(`  ⚠ ${name.padEnd(6)} ${prev.id} ${prev.name}: same Google place as ${resort.id} (closer there), removed`);
          }
          claimed.set(result.place_id, { id: resort.id, name: resort.name, ref: resort.id, distance: result.distance_m });
          const entry = { ...ratings[resort.id], [name]: result };
          delete entry[`${name}_miss`];
          ratings[resort.id] = entry;
          summary[name].matched += 1;
          log(`  ✓ ${name.padEnd(6)} ${resort.id} ${resort.name} → ${result.rating} (${result.count}) "${result.matched_name}" ${result.distance_m} m`);
        } else {
          summary[name].unmatched += 1;
          markMiss(resort, name, 'no result nearby');
          log(`  · ${name.padEnd(6)} ${resort.id} ${resort.name}: no match within ${MAX_MATCH_METRES} m`);
        }
      } catch (error) {
        summary[name].failed += 1;
        log(`  ✗ ${name.padEnd(6)} ${resort.id} ${resort.name}: ${error.message}`);
      }
      if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
    }
  }
  return { ratings, summary };
}

// ------------------------------------------------------------------- CLI
const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}`))?.split('=')[1];
  const dryRun = process.argv.includes('--dry-run');
  const only = arg('only');
  const limit = arg('limit') ? Number(arg('limit')) : undefined;
  // Re-check only on explicit request: --recheck=all | --recheck=hrg-012,hrg-019 (or env RECHECK)
  const recheckRaw = (arg('recheck') ?? process.env.RECHECK ?? '').trim();
  const recheck = recheckRaw === 'all' ? 'all' : recheckRaw.split(/[,\s]+/).filter(Boolean);
  // trim: a secret pasted with a trailing newline/space is a common cause of "API key not valid"
  const keys = Object.fromEntries(Object.entries(PROVIDERS).map(([n, p]) => [n, process.env[p.env]?.trim()]));
  const seed = JSON.parse(fs.readFileSync(RESORTS_PATH, 'utf8'));
  const existing = fs.existsSync(RATINGS_PATH) ? JSON.parse(fs.readFileSync(RATINGS_PATH, 'utf8')) : {};

  const active = Object.entries(PROVIDERS).filter(([n]) => (!only || only === n) && keys[n]).map(([n]) => n);
  console.log(`Resorts: ${limit ?? seed.length} · providers with keys: ${active.join(', ') || 'none'}`);
  for (const [n, p] of Object.entries(PROVIDERS)) if (!keys[n]) console.log(`  (skip ${n}: set ${p.env})`);
  if (dryRun || !active.length) {
    console.log(dryRun ? 'Dry run: no requests sent.' : 'Nothing to do.');
    process.exit(0);
  }

  const { ratings, summary } = await fetchAll({ seed, existing, keys, only, limit, recheck });
  fs.writeFileSync(RATINGS_PATH, `${JSON.stringify(ratings, null, 2)}\n`);
  console.log('Summary:', JSON.stringify(summary));
  console.log(`Wrote ${path.relative(ROOT, RATINGS_PATH)}. Rebuilding data…`);
  await import('./build_data.mjs');
}
