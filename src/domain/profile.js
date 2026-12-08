/**
 * Resort profile: everything the row and detail layouts derive from one
 * record. Pure and Node-testable. Unknown stays unknown: no function here
 * fills a gap with a default value.
 */
import { platformBreakdown, scoreTone } from '../scoring.js';
import { BEACH_LABELS, FACILITY_LABELS, PRICE_WORDS, priceLabel } from './catalog.js';

export const FACILITY_KEYS = ['aqua_park', 'kids_club', 'spa', 'gym', 'dive_centre', 'kite_centre'];

/** 'yes' | 'no' | 'unknown' per facility, with its evidence level. */
export function facilityStates(resort) {
  const facts = resort.research?.facts ?? {};
  return FACILITY_KEYS.map((key) => {
    const v = facts[key]?.v;
    return { key, label: FACILITY_LABELS[key], state: v === true ? 'yes' : v === false ? 'no' : 'unknown', lvl: facts[key]?.lvl ?? null };
  });
}

/** Restaurants vs bars/cafés and how many outlets are included in the board. */
export function diningSummary(resort) {
  const fact = resort.research?.facts?.dining;
  if (!fact) return null;
  let restaurants = 0;
  let bars = 0;
  let included = 0;
  for (const [kind, { n, ai }] of Object.entries(fact.v)) {
    if (kind === 'bars' || kind === 'cafes') bars += n;
    else restaurants += n;
    if (ai === 'included') included += n;
  }
  return { restaurants, bars, total: restaurants + bars, included, lvl: fact.lvl };
}

/** Score, band, per-platform ratings and review volume. */
export function ratingSummary(resort) {
  const platforms = platformBreakdown(resort);
  return {
    score: resort.composite_score,
    band: scoreTone(resort.composite_score),
    platforms,
    hc: platforms.find((p) => p.key === 'hc') ?? null,
    reviews: platforms.reduce((n, p) => n + p.count, 0),
  };
}

/** Guest-comment summary: researched or not, with the strongest points first. */
export function prosCons(resort) {
  const research = resort.research;
  const byWeight = (list) => [...(list ?? [])].sort((a, b) => b.n - a.n);
  return { researched: Boolean(research), pros: byWeight(research?.upsides), cons: byWeight(research?.downsides), period: research?.period ?? null };
}

/**
 * Comparable metrics. `better`: 'high' | 'low' | 'none' (size: neither is
 * better, so positions read "larger than" instead of "better than").
 */
export const METRICS = {
  score: { label: 'Score', unit: '', get: (r) => r.composite_score, better: 'high' },
  hc: { label: 'HolidayCheck', unit: '/6', get: (r) => r.hc_rating, better: 'high' },
  reviews: { label: 'Reviews', unit: '', get: (r) => (ratingSummary(r).reviews || null), better: 'high' },
  rooms: { label: 'Rooms', unit: '', get: (r) => r.research?.facts?.rooms?.v ?? null, better: 'none' },
  size: { label: 'Site size', unit: ' ha', get: (r) => r.selection?.footprint_ha ?? null, better: 'none' },
  airport: { label: 'Airport', unit: ' km', get: (r) => r.distances.airport_km, better: 'low' },
  town: { label: 'Town centre', unit: ' km', get: (r) => r.distances.town_km ?? null, better: 'low' },
  coast: { label: 'To the sea', unit: ' m', get: (r) => r.selection?.coast_distance_m ?? null, better: 'low' },
};

/**
 * Rank every resort on every metric, overall and within its area.
 * position(): { value, pct (0..1, share of known values it beats or ties,
 * in the metric's "better" direction; for 'none', share it is larger than),
 * rank (1 = best/largest), of, zoneRank, zoneOf } — or null when unknown.
 */
export function createStats(resorts) {
  const order = (key) => {
    const { get, better } = METRICS[key];
    const dir = better === 'low' ? 1 : -1; // rank 1 first
    return resorts.filter((r) => get(r) != null).sort((a, b) => dir * (get(a) - get(b)));
  };
  const overall = Object.fromEntries(Object.keys(METRICS).map((k) => [k, order(k)]));
  return {
    position(resort, key) {
      const { get, better } = METRICS[key];
      const value = get(resort);
      if (value == null) return null;
      const list = overall[key];
      const beats = (other) => (better === 'low' ? value <= get(other) : value >= get(other));
      const rank = list.findIndex((r) => (better === 'low' ? get(r) >= value : get(r) <= value)) + 1;
      const zone = list.filter((r) => r.zone === resort.zone);
      const zoneRank = zone.findIndex((r) => (better === 'low' ? get(r) >= value : get(r) <= value)) + 1;
      const others = list.filter((r) => r.id !== resort.id);
      const pct = others.length ? others.filter(beats).length / others.length : 1;
      return { value, pct, rank, of: list.length, zoneRank, zoneOf: zone.length };
    },
  };
}

const km = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`;

/**
 * Traveller checklist. status: 'yes' (confirmed), 'no' (confirmed absent),
 * 'unknown' (no data), 'info' (known value, not a yes/no question).
 */
export function checklist(resort) {
  const facts = resort.research?.facts ?? {};
  const fac = Object.fromEntries(facilityStates(resort).map((f) => [f.key, f]));
  const { score, band, hc } = ratingSummary(resort);
  const either = (a, b) => (a.state === 'yes' || b.state === 'yes' ? 'yes' : a.state === 'no' && b.state === 'no' ? 'no' : 'unknown');
  const minAge = facts.min_age?.v ?? null;
  const adultsOnly = minAge != null || resort.decision_tags.guest_profile.includes('adults_only');
  const rows = [
    { key: 'rating', label: 'Well rated', status: score == null ? 'unknown' : score >= 75 ? 'yes' : 'no', value: score == null ? 'Not yet rated' : `${Math.round(score)} · ${band.label}${hc ? ` · HC ${hc.rating.toFixed(1)}/6` : ''}` },
    { key: 'beach', label: 'Beach', status: resort.decision_tags.beach_type ? 'info' : 'unknown', value: BEACH_LABELS[resort.decision_tags.beach_type] ?? 'Unknown', lvl: resort.levels?.beach_type },
    { key: 'board', label: 'Board', status: resort.food_concept ? 'info' : 'unknown', value: resort.food_concept ?? 'Unknown', lvl: resort.levels?.food_concept },
    { key: 'price', label: 'Price', status: resort.price_tier != null ? 'info' : 'unknown', value: resort.price_tier != null ? `${priceLabel(resort.price_tier)} ${PRICE_WORDS[resort.price_tier]}` : 'Unknown', lvl: resort.levels?.price_tier },
    adultsOnly
      ? { key: 'kids', label: 'Adults only', status: 'yes', value: minAge != null ? `${minAge}+` : 'Yes', lvl: facts.min_age?.lvl ?? resort.levels?.guest_profile }
      : { key: 'kids', label: "Kids' club", status: fac.kids_club.state, value: fac.kids_club.state === 'unknown' ? 'Unknown' : fac.kids_club.state === 'yes' ? 'Yes' : 'No', lvl: fac.kids_club.lvl },
    { key: 'aqua', label: 'Aqua park', status: fac.aqua_park.state, value: { yes: 'Yes', no: 'No', unknown: 'Unknown' }[fac.aqua_park.state], lvl: fac.aqua_park.lvl },
    { key: 'wellness', label: 'Spa or gym', status: either(fac.spa, fac.gym), value: [fac.spa.state === 'yes' && 'Spa', fac.gym.state === 'yes' && 'Gym'].filter(Boolean).join(' + ') || 'Unknown' },
    { key: 'sports', label: 'Dive or kite', status: either(fac.dive_centre, fac.kite_centre), value: [fac.dive_centre.state === 'yes' && 'Dive', fac.kite_centre.state === 'yes' && 'Kite'].filter(Boolean).join(' + ') || 'Unknown' },
    { key: 'transfer', label: 'Short transfer', status: resort.distances.airport_km <= 25 ? 'yes' : 'no', value: `${km(resort.distances.airport_km)} to airport` },
    { key: 'town', label: 'Near a town', status: resort.distances.town_km == null ? 'unknown' : resort.distances.town_km <= 3 ? 'yes' : 'no', value: resort.distances.town_km == null ? 'Unknown' : `${km(resort.distances.town_km)} · ${resort.distances.town}` },
  ];
  return rows;
}
