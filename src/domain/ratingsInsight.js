/**
 * Ratings insight for the K2 card and the tabbed detail (ADR-0010).
 * Pure and Node-testable. Unknown stays unknown; HolidayCheck tags only ever
 * add a "yes" (their absence means "not listed", never "no").
 */
import { PLATFORM_SCALES } from '../scoring.js';

/** Fewer reviews than this on a platform → labelled "few reviews". */
export const THIN_REVIEWS = 20;
/** Share of 1–2 star reviews (Tripadvisor) at or above which a resort reads as polarising. */
export const POLARISING_PCT = 15;
/** A traveller type is "rated highest" only with this lead (one decimal on a 1–6 scale). */
export const TRAVELLER_LEAD = 0.1;
const TRAVELLER_MIN_REVIEWS = 20;
/** Category cell is marked above/below average when it differs by at least this. */
export const AVERAGE_DELTA = 0.2;

const PLATFORMS = ['google', 'hc', 'ta'];

/** Per platform: rating, scale, count, thin/unverified flags and "top x %" among rated resorts. */
export function platformRows(resort, resorts) {
  return PLATFORMS.map((key) => {
    const rating = resort[`${key}_rating`];
    const count = resort[`${key}_count`] ?? 0;
    const scale = PLATFORM_SCALES[key];
    const base = { key, label: scale.label, max: scale.max, rating, count, thin: rating != null && count < THIN_REVIEWS, unverified: (resort.match_unverified ?? []).includes(key) };
    if (rating == null) return { ...base, top: null, pos: null };
    const rated = resorts.filter((r) => r[`${key}_rating`] != null);
    const better = rated.filter((r) => r[`${key}_rating`] > rating).length;
    return { ...base, top: Math.max(1, Math.ceil(((better + 1) / rated.length) * 100)), pos: rated.length > 1 ? 1 - better / (rated.length - 1) : 1, of: rated.length };
  });
}

/** Category rows: HolidayCheck aspect (1–6) and Tripadvisor sub-rating (1–5) side by side. */
export const CATEGORIES = [
  { key: 'rooms', label: 'Rooms', hc: 'room', ta: 'rooms' },
  { key: 'service', label: 'Service', hc: 'service', ta: 'service' },
  { key: 'location', label: 'Location', hc: 'location', ta: 'location' },
  { key: 'food', label: 'Food', hc: 'food', ta: null },
  { key: 'cleanliness', label: 'Cleanliness', hc: null, ta: 'cleanliness' },
  { key: 'value', label: 'Value', hc: null, ta: 'value' },
  { key: 'sleep', label: 'Sleep', hc: null, ta: 'sleep' },
  { key: 'sport', label: 'Sport & leisure', hc: 'sport', ta: null },
  { key: 'hotel', label: 'Hotel overall', hc: 'hotel', ta: null },
];
const hcOf = (r, k) => (k ? r.hc_detail?.aspects?.[k] ?? null : null);
const taOf = (r, k) => (k ? r.ta_sub?.[k] ?? null : null);
const mean = (values) => { const v = values.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** Averages over all resorts per category and platform (computed once per dataset). */
export function categoryAverages(resorts) {
  return Object.fromEntries(CATEGORIES.map((c) => [c.key, { hc: mean(resorts.map((r) => hcOf(r, c.hc))), ta: mean(resorts.map((r) => taOf(r, c.ta))) }]));
}

/** Rows with at least one value; each cell { v, max, vs: 'above' | 'below' | null }. */
export function categoryMatrix(resort, averages) {
  const cell = (v, avg, max) => (v == null ? null : { v, max, vs: avg == null || Math.abs(v - avg) < AVERAGE_DELTA ? null : v > avg ? 'above' : 'below', avg });
  return CATEGORIES
    .map((c) => ({ key: c.key, label: c.label, hc: cell(hcOf(resort, c.hc), averages[c.key].hc, 6), ta: cell(taOf(resort, c.ta), averages[c.key].ta, 5) }))
    .filter((row) => row.hc || row.ta);
}

/** Strongest and weakest category (HolidayCheck first, else Tripadvisor); null without categories. */
export function strengths(resort) {
  const pick = (entries, source) => {
    const known = entries.filter(([, v]) => v != null);
    if (known.length < 2) return null;
    const best = known.reduce((a, b) => (b[1] > a[1] ? b : a));
    const worst = known.reduce((a, b) => (b[1] < a[1] ? b : a));
    if (best[1] === worst[1]) return null;
    return { source, best: { label: best[0], v: best[1] }, worst: { label: worst[0], v: worst[1] } };
  };
  return pick(CATEGORIES.filter((c) => c.hc).map((c) => [c.label, hcOf(resort, c.hc)]), 'hc')
    ?? pick(CATEGORIES.filter((c) => c.ta).map((c) => [c.label, taOf(resort, c.ta)]), 'ta');
}

export const TRAVELLERS = [['couple', 'Couples'], ['family', 'Families'], ['friends', 'Friends'], ['single', 'Solo']];

/** HolidayCheck by traveller type: rows, who reviews most, who rates highest (only with a clear lead). */
export function travellerSummary(resort) {
  const by = resort.hc_detail?.by_traveler;
  if (!by) return null;
  const rows = TRAVELLERS.filter(([k]) => by[k]?.count).map(([k, label]) => ({ key: k, label, ...by[k] }));
  if (!rows.length) return null;
  const total = rows.reduce((n, r) => n + r.count, 0);
  const mostly = rows.reduce((a, b) => (b.count > a.count ? b : a));
  const ranked = rows.filter((r) => r.count >= TRAVELLER_MIN_REVIEWS && r.rating != null).sort((a, b) => b.rating - a.rating);
  const lead = ranked.length > 1 ? Math.round(ranked[0].rating * 10) - Math.round(ranked[1].rating * 10) : 0;
  return {
    rows,
    total,
    mostly: { label: mostly.label, share: Math.round((mostly.count / total) * 100) },
    highest: ranked.length > 1 && lead >= TRAVELLER_LEAD * 10 ? ranked[0] : null,
    alike: ranked.length > 1 && lead < TRAVELLER_LEAD * 10,
  };
}

/** Tripadvisor star spread: percentages 5★ → 1★, total, share of 1–2 star reviews. */
export function reviewSpread(resort) {
  const s = resort.ta_spread;
  if (!s) return null;
  const total = s.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const names = ['Terrible', 'Poor', 'Average', 'Very good', 'Excellent'];
  const rows = [4, 3, 2, 1, 0].map((i) => ({ stars: i + 1, label: names[i], count: s[i], pct: Math.round((s[i] / total) * 100) }));
  const low = Math.round(((s[0] + s[1]) / total) * 100);
  return { total, rows, low, polarising: low >= POLARISING_PCT };
}

/** HolidayCheck "fingerprint" tags: what guests highlight, in HolidayCheck's order. */
const FINGERPRINT = {
  FINGERPRINT_SERVICE: 'Service', FINGERPRINT_FOOD: 'Food', FINGERPRINT_POOL: 'Pool area', FINGERPRINT_BEACH: 'Beach',
  FINGERPRINT_CLEANLINESS: 'Cleanliness', FINGERPRINT_VALUE_FOR_MONEY: 'Value for money', FINGERPRINT_COUPLE: 'For couples',
  FINGERPRINT_FAMILY: 'For families', FINGERPRINT_ACTIVITY: 'Activities', FINGERPRINT_BARRIER_FREE: 'Accessibility',
};
export function guestHighlights(resort) {
  return (resort.hc_detail?.tag_codes ?? []).filter((c) => FINGERPRINT[c]).map((c) => FINGERPRINT[c]);
}

/**
 * Twelve features. Research facts win (yes/no with their level); otherwise a
 * HolidayCheck tag gives "yes" at level C; with tags but no match → 'not_listed';
 * with no tags at all → 'unknown'.
 */
export const FEATURES = [
  { key: 'spa', label: 'Spa', fact: 'spa', tags: ['SPA'] },
  { key: 'gym', label: 'Gym', fact: 'gym', tags: ['FITNESS'] },
  { key: 'kids_club', label: 'Kids club', fact: 'kids_club', tags: [] },
  { key: 'aqua_park', label: 'Aqua park', fact: 'aqua_park', tags: ['WATERPARK'] },
  { key: 'dive_centre', label: 'Dive centre', fact: 'dive_centre', tags: [] },
  { key: 'kite_centre', label: 'Kite centre', fact: 'kite_centre', tags: ['KITESURFING'] },
  { key: 'house_reef', label: 'House reef', tags: ['HOUSE_REEF'] },
  { key: 'sandy_beach', label: 'Sandy beach', tags: ['SANDY_BEACH', 'SANDY_BAY', 'DREAM_BEACH', 'NATURAL_BEACH'] },
  { key: 'private_beach', label: 'Private beach', tags: ['PRIVATE_BEACH'] },
  { key: 'entertainment', label: 'Entertainment', tags: ['ANIMATION', 'EVENING_PROGRAM'] },
  { key: 'quiet', label: 'Quiet atmosphere', tags: ['QUIET_ATMOSPHERE'] },
  { key: 'step_free', label: 'Step-free access', tags: ['FINGERPRINT_BARRIER_FREE', 'DISABILITY_ACCESS'] },
];
export function featureStates(resort) {
  const facts = resort.research?.facts ?? {};
  const tags = new Set(resort.hc_detail?.tag_codes ?? []);
  return FEATURES.map((f) => {
    const fact = f.fact ? facts[f.fact] : null;
    if (fact && typeof fact.v === 'boolean') return { key: f.key, label: f.label, state: fact.v ? 'yes' : 'no', lvl: fact.lvl ?? null };
    if (f.tags.some((t) => tags.has(t))) return { key: f.key, label: f.label, state: 'yes', lvl: 'C', from: 'tag' };
    return { key: f.key, label: f.label, state: tags.size && f.tags.length ? 'not_listed' : 'unknown', lvl: null };
  });
}

/** Age policy: researched minimum age first, else HolidayCheck's adults-only tag (level C). */
export function agePolicy(resort) {
  const f = resort.research?.facts?.min_age;
  if (f?.v) return { label: `${f.v}+ only`, lvl: f.lvl };
  if ((resort.hc_detail?.tag_codes ?? []).includes('ADULTS_ONLY')) return { label: 'Adults only', lvl: 'C' };
  return null;
}
