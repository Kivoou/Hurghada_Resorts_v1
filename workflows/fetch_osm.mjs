#!/usr/bin/env node
/**
 * Refresh the OpenStreetMap snapshot used by select_resorts.mjs:
 *   workflows/osm/hotels.json     every named tourism=hotel|resort / leisure=resort in the area
 *   workflows/osm/coastline.json  natural=coastline as compact [lat,lng] polylines
 *
 * The snapshot is committed so selection is reproducible and offline; refresh it
 * deliberately (OSM data changes). Public Overpass servers are flaky, so each
 * query tries several endpoints with retries and validates the JSON.
 *
 * Usage: node workflows/fetch_osm.mjs
 * Data © OpenStreetMap contributors, ODbL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'workflows/osm');

export const AREA_BBOX = { south: 26.7, west: 33.6, north: 27.45, east: 34.05 };
const COAST_PAD = 0.05; // coastline fetched slightly wider so edge hotels measure correctly

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const ATTEMPTS_PER_ENDPOINT = 4;
const RETRY_DELAY_MS = 8000;
const REQUEST_TIMEOUT_MS = 200_000;
const MIN_SHARE_OF_PREVIOUS = 0.8; // reject a refresh that lost >20 % of hotels

const bboxStr = ({ south, west, north, east }) => `${south},${west},${north},${east}`;

export const HOTELS_QUERY = `[out:json][timeout:180];(
  nwr["tourism"~"^(hotel|resort)$"]["name"](${bboxStr(AREA_BBOX)});
  nwr["leisure"="resort"]["name"](${bboxStr(AREA_BBOX)});
);out tags center bb;`;

export const COAST_QUERY = `[out:json][timeout:180];way["natural"="coastline"](${bboxStr({
  south: AREA_BBOX.south - COAST_PAD, west: AREA_BBOX.west - COAST_PAD,
  north: AREA_BBOX.north + COAST_PAD, east: AREA_BBOX.east + COAST_PAD,
})});out geom;`;

const round5 = (n) => Math.round(n * 1e5) / 1e5;

/** Keep only what selection needs: id, tags, centre, bounds. */
export function normalizeHotels(elements) {
  return elements
    .map((e) => {
      const b = e.bounds;
      const center = e.center ?? (b ? { lat: (b.minlat + b.maxlat) / 2, lon: (b.minlon + b.maxlon) / 2 } : { lat: e.lat, lon: e.lon });
      return {
        osm_ref: `${e.type}/${e.id}`,
        tags: e.tags,
        center: { lat: round5(center.lat), lng: round5(center.lon) },
        bounds: b ? { south: round5(b.minlat), west: round5(b.minlon), north: round5(b.maxlat), east: round5(b.maxlon) } : null,
      };
    })
    .sort((a, b) => a.osm_ref.localeCompare(b.osm_ref));
}

export function normalizeCoast(elements) {
  return elements
    .filter((w) => Array.isArray(w.geometry) && w.geometry.length > 1)
    .map((w) => w.geometry.map((p) => [round5(p.lat), round5(p.lon)]));
}

async function overpass(query, label) {
  for (const endpoint of ENDPOINTS) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_ENDPOINT; attempt += 1) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'resort-prototype/0.1' },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        const text = await res.text();
        if (res.ok && text.startsWith('{')) {
          const json = JSON.parse(text);
          if (Array.isArray(json.elements) && json.elements.length) {
            console.log(`✓ ${label}: ${json.elements.length} elements from ${new URL(endpoint).host}`);
            return json.elements;
          }
        }
        console.log(`  ${label}: ${new URL(endpoint).host} attempt ${attempt} → HTTP ${res.status}, unusable body`);
      } catch (error) {
        console.log(`  ${label}: ${new URL(endpoint).host} attempt ${attempt} → ${error.message}`);
      }
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
  throw new Error(`${label}: all Overpass endpoints failed`);
}

export function writeSnapshot({ hotels, coastline, source }) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const meta = { fetched_at: new Date().toISOString().slice(0, 10), source, license: 'ODbL, © OpenStreetMap contributors', bbox: AREA_BBOX };
  fs.writeFileSync(path.join(OUT_DIR, 'hotels.json'), `${JSON.stringify({ meta, hotels }, null, 1)}\n`);
  fs.writeFileSync(path.join(OUT_DIR, 'coastline.json'), `${JSON.stringify({ meta, lines: coastline })}\n`);
  console.log(`Wrote workflows/osm/ (${hotels.length} hotels, ${coastline.length} coastline ways)`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const hotels = normalizeHotels(await overpass(HOTELS_QUERY, 'hotels'));
  const coastline = normalizeCoast(await overpass(COAST_QUERY, 'coastline'));

  // Guard against partial answers from a lagging mirror: keep the old snapshot instead.
  const previousPath = path.join(OUT_DIR, 'hotels.json');
  const previous = fs.existsSync(previousPath) ? JSON.parse(fs.readFileSync(previousPath, 'utf8')).hotels.length : 0;
  if (hotels.length < previous * MIN_SHARE_OF_PREVIOUS) {
    console.error(`✗ Only ${hotels.length} hotels vs ${previous} before (< ${MIN_SHARE_OF_PREVIOUS * 100} %). Keeping the existing snapshot.`);
    process.exit(1);
  }
  writeSnapshot({ hotels, coastline, source: 'Overpass API' });
}
