/**
 * Side-by-side comparison of up to three resorts. Values carry their evidence
 * level so a "difference" between two estimates is never shown as certain.
 */
import { BEACH_LABELS, BOARD_MONOGRAM, FACILITY_LABELS, GUEST_LABELS, PRICE_WORDS, priceLabel } from './catalog.js';
import { completeness } from './insights.js';

export const MAX_COMPARE = 3;

const fact = (r, k) => r.research?.facts?.[k];
const yesNo = (f) => (f == null ? null : f.v ? 'Yes' : 'No');

/** Field definitions: label, value getter → { v, lvl }. `v === null` reads "Unknown". */
export const COMPARE_FIELDS = [
  { key: 'score', label: 'Score', get: (r) => ({ v: r.composite_score != null ? Math.round(r.composite_score) : null, empty: 'Ratings pending' }) },
  { key: 'zone', label: 'Area', get: (r) => ({ v: r.zone }) },
  { key: 'price', label: 'Price', get: (r) => ({ v: r.price_tier != null ? `${priceLabel(r.price_tier)} ${PRICE_WORDS[r.price_tier]}` : null, lvl: r.levels?.price_tier }) },
  { key: 'board', label: 'Board', get: (r) => ({ v: r.food_concept ? `${BOARD_MONOGRAM[r.food_concept]} · ${r.food_concept}` : null, lvl: r.levels?.food_concept }) },
  { key: 'beach', label: 'Beach', get: (r) => ({ v: r.decision_tags.beach_type ? BEACH_LABELS[r.decision_tags.beach_type] : null, lvl: r.levels?.beach_type }) },
  { key: 'guests', label: 'Ideal for', get: (r) => ({ v: r.decision_tags.guest_profile.length ? r.decision_tags.guest_profile.map((g) => GUEST_LABELS[g]).join(', ') : null, lvl: r.levels?.guest_profile }) },
  { key: 'airport', label: 'Airport', get: (r) => ({ v: `${r.distances.airport_km} km` }) },
  { key: 'stars', label: 'Category', get: (r) => ({ v: r.stars ? `${r.stars}★` : null }) },
  { key: 'rooms', label: 'Rooms', get: (r) => ({ v: fact(r, 'rooms')?.v ?? null, lvl: fact(r, 'rooms')?.lvl }) },
  { key: 'built', label: 'Built', get: (r) => ({ v: fact(r, 'year_built')?.v ?? null, lvl: fact(r, 'year_built')?.lvl }) },
  { key: 'renovated', label: 'Renovated', get: (r) => ({ v: fact(r, 'renovation')?.v ?? null, lvl: fact(r, 'renovation')?.lvl }) },
  ...['aqua_park', 'kids_club', 'dive_centre', 'spa'].map((k) => ({
    key: k, label: FACILITY_LABELS[k], get: (r) => ({ v: yesNo(fact(r, k)), lvl: fact(r, k)?.lvl }),
  })),
  { key: 'data', label: 'Data complete', get: (r) => ({ v: `${completeness(r).filled} of 4` }) },
];

/** Rows of { key, label, cells:[{v,lvl,empty}], differs } — differs only counts known values. */
export function compareRows(resorts) {
  return COMPARE_FIELDS.map((field) => {
    const cells = resorts.map((r) => field.get(r));
    const known = cells.map((c) => c.v).filter((v) => v != null).map(String);
    return { key: field.key, label: field.label, cells, differs: new Set(known).size > 1 };
  });
}

/**
 * "Why this match": one line per active preference with hit / miss, mirroring
 * computeMatchScore's fit dimensions exactly.
 */
export function whyMatch(resort, prefs) {
  const tags = resort.decision_tags;
  const lines = [];
  if (prefs.beachTypes.length) lines.push({ label: `Beach: ${prefs.beachTypes.map((b) => BEACH_LABELS[b]).join(' / ')}`, hit: prefs.beachTypes.includes(tags.beach_type) });
  if (prefs.zones.length) lines.push({ label: `Area: ${prefs.zones.join(' / ')}`, hit: prefs.zones.includes(resort.zone) });
  if (prefs.foodConcepts.length) lines.push({ label: `Board: ${prefs.foodConcepts.join(' / ')}`, hit: prefs.foodConcepts.includes(resort.food_concept) });
  if (prefs.priceTiers.length) lines.push({ label: `Price: ${prefs.priceTiers.map(priceLabel).join(' / ')}`, hit: prefs.priceTiers.includes(resort.price_tier) });
  for (const p of prefs.guestProfiles) lines.push({ label: GUEST_LABELS[p], hit: tags.guest_profile.includes(p) });
  for (const k of prefs.facilities ?? []) lines.push({ label: FACILITY_LABELS[k], hit: fact(resort, k)?.v === true });
  return lines;
}
