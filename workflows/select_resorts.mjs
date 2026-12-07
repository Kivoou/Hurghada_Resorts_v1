/**
 * Rule-based resort selection from the committed OpenStreetMap snapshot.
 * No hand-picking: every resort in the app passes the same rules, and every
 * rejection is counted. Change a rule here and rebuild (`npm run data`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The selection rules. Each is applied in order; see SELECTION.md. */
export const RULES = {
  maxCoastDistanceM: 300, // R2 beachfront: centre or site edge within this distance of the coastline
  minFootprintHa: 1.5, // R3 resort-sized site (OSM outline bounding box)
  minStarsWithoutOutline: 4, // R3 fallback for point-only entries with no outline
  excludeName: /hostel|apartment|guest ?house|\bcamp\b|condo|\bflats?\b|\bvillas?\b|backpack/i, // R4
  unlessName: /hotel|resort|club|palace|lodge/i, // R4 exception
  duplicateWithinM: 100, // R5 entries this close are the same site
  sameNameWithinM: 1000, // R5 identical names this close are the same resort
  perZone: 8, // R7 keep the N largest sites per zone
};

/** Latitude bands, north → south (R6). */
export const ZONE_BANDS = [
  { minLat: 27.33, zone: 'El Gouna' },
  { minLat: 27.235, zone: 'Hurghada North' },
  { minLat: 27.17, zone: 'Hurghada Downtown' },
  { minLat: 27.08, zone: 'Hurghada South' },
  { minLat: 27.005, zone: 'Sahl Hasheesh' },
  { minLat: 26.95, zone: 'Makadi Bay' },
  { minLat: 26.82, zone: 'Soma Bay' },
  { minLat: -90, zone: 'Safaga' },
];
export const zoneFor = (lat) => ZONE_BANDS.find((b) => lat >= b.minLat).zone;

// Local equirectangular projection (metres). Error < 0.5 % over this 80 km strip.
const DEG = Math.PI / 180;
const KX = Math.cos(27 * DEG) * 6371000 * DEG;
const KY = 6371000 * DEG;
const project = (lat, lng) => [lng * KX, lat * KY];
const metresBetween = (a, b) => Math.hypot((a.lng - b.lng) * KX, (a.lat - b.lat) * KY);

function pointSegmentDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

const ARABIC = /[؀-ۿ]/;
/** Display name: English tag first, else the main name if written in Latin script. */
export function displayName(tags) {
  if (tags['name:en']) return tags['name:en'].trim();
  const name = tags.name?.trim();
  return name && /[A-Za-z]/.test(name) && !ARABIC.test(name) ? name : null;
}
const normaliseName = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * @param {{hotels: object[], coastline: number[][][]}} snapshot
 * @returns {{ selected: object[], steps: {rule:string, remaining:number, removed:string[]}[], zoneCandidates: Record<string, number> }}
 */
export function selectResorts({ hotels, coastline }, rules = RULES) {
  const segments = coastline.flatMap((line) =>
    line.slice(1).map((pt, i) => [project(...line[i]), project(...pt)]));
  const coastDistance = (points) =>
    Math.min(...points.map((p) => Math.min(...segments.map(([a, b]) => pointSegmentDistance(p, a, b)))));

  const steps = [];
  const apply = (rule, list, keep) => {
    const kept = list.filter(keep);
    const keptSet = new Set(kept);
    steps.push({ rule, remaining: kept.length, removed: list.filter((x) => !keptSet.has(x)).map((x) => x.name ?? x.osm_ref) });
    return kept;
  };

  // R1: named in Latin script (needed for display + search)
  let pool = hotels.map((h) => {
    const b = h.bounds;
    const corners = b ? [[b.south, b.west], [b.south, b.east], [b.north, b.west], [b.north, b.east]] : [];
    return {
      ...h,
      name: displayName(h.tags),
      stars: Number.parseInt(h.tags.stars, 10) || null,
      footprintHa: b ? ((b.east - b.west) * KX * (b.north - b.south) * KY) / 10_000 : null,
      coastDistanceM: coastDistance([[h.center.lat, h.center.lng], ...corners].map(([la, ln]) => project(la, ln))),
    };
  });
  steps.push({ rule: 'R0 OSM hotels & resorts in area', remaining: pool.length, removed: [] });
  pool = apply('R1 has a Latin-script name', pool, (h) => h.name);
  pool = apply(`R2 beachfront (≤ ${rules.maxCoastDistanceM} m from coastline)`, pool, (h) => h.coastDistanceM <= rules.maxCoastDistanceM);
  pool = apply(`R3 resort-sized (site ≥ ${rules.minFootprintHa} ha, or ${rules.minStarsWithoutOutline}+ stars if no outline)`, pool,
    (h) => (h.footprintHa != null ? h.footprintHa >= rules.minFootprintHa : (h.stars ?? 0) >= rules.minStarsWithoutOutline));
  pool = apply('R4 not a hostel / apartment / villa complex', pool,
    (h) => !(rules.excludeName.test(h.name) && !rules.unlessName.test(h.name)));

  // R5: dedupe — biggest first, later near/same-name entries are the same resort
  const bySize = [...pool].sort((a, b) => (b.footprintHa ?? -1) - (a.footprintHa ?? -1) || (b.stars ?? 0) - (a.stars ?? 0) || a.osm_ref.localeCompare(b.osm_ref));
  const unique = [];
  for (const h of bySize) {
    const dup = unique.some((u) => {
      const d = metresBetween(u.center, h.center);
      return d <= rules.duplicateWithinM || (d <= rules.sameNameWithinM && normaliseName(u.name) === normaliseName(h.name));
    });
    if (!dup) unique.push(h);
  }
  steps.push({ rule: `R5 duplicates merged (≤ ${rules.duplicateWithinM} m, or same name ≤ ${rules.sameNameWithinM} m)`, remaining: unique.length,
    removed: bySize.filter((h) => !unique.includes(h)).map((h) => h.name) });

  // R6 zone, R7 top N per zone by site size (point-only entries rank after outlines, by stars)
  const byZone = new Map();
  for (const h of unique) {
    const zone = zoneFor(h.center.lat);
    if (!byZone.has(zone)) byZone.set(zone, []);
    byZone.get(zone).push({ ...h, zone });
  }
  const zoneCandidates = {};
  const selected = [];
  for (const [zone, list] of byZone) {
    list.sort((a, b) => (b.footprintHa ?? -1) - (a.footprintHa ?? -1) || (b.stars ?? 0) - (a.stars ?? 0) || a.name.localeCompare(b.name));
    zoneCandidates[zone] = list.length;
    list.slice(0, rules.perZone).forEach((h, i) => selected.push({ ...h, zoneRank: i + 1 }));
  }
  steps.push({ rule: `R7 largest ${rules.perZone} per zone`, remaining: selected.length,
    removed: [...byZone.values()].flatMap((l) => l.slice(rules.perZone).map((h) => h.name)) });

  selected.sort((a, b) => b.center.lat - a.center.lat); // north → south
  return { selected, steps, zoneCandidates };
}

export function loadSnapshot() {
  const hotels = JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/osm/hotels.json'), 'utf8'));
  const coast = JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/osm/coastline.json'), 'utf8'));
  return { hotels: hotels.hotels, coastline: coast.lines, meta: hotels.meta };
}
