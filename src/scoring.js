/**
 * Scoring model — pure functions, no browser/React deps.
 * Shared by the UI and by workflows/build_data.mjs (single source of truth). Tests: src/scoring.test.mjs.
 */

/** Native rating scale of each review platform. */
export const PLATFORM_SCALES = {
  google: { min: 1, max: 5, label: 'Google' },
  hc: { min: 1, max: 6, label: 'HolidayCheck' },
  ta: { min: 1, max: 5, label: 'Tripadvisor' },
};

export const PRIOR_MEAN = 0.72; // expected quality on a 0..1 scale
export const PRIOR_WEIGHT = 250; // pseudo-reviews that pull thin samples toward the prior

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

/** Map a platform rating onto 0..1. */
export const normalizeRating = (rating, { min, max }) => clamp((rating - min) / (max - min), 0, 1);

/** Bayesian shrinkage: few reviews → closer to the prior mean. */
const shrink = (normalised, count) =>
  (count * normalised + PRIOR_WEIGHT * PRIOR_MEAN) / (count + PRIOR_WEIGHT);

/**
 * Per-platform breakdown used by the detail view and by the composite.
 * Platforms without a rating yet (null) are omitted.
 */
export function platformBreakdown(resort) {
  return [
    { key: 'google', rating: resort.google_rating, count: resort.google_count },
    { key: 'hc', rating: resort.hc_rating, count: resort.hc_count },
    { key: 'ta', rating: resort.ta_rating, count: resort.ta_count },
  ]
    .filter((entry) => entry.rating != null)
    .map((entry) => {
      const scale = PLATFORM_SCALES[entry.key];
      return { ...entry, count: entry.count ?? 0, ...scale, normalised: normalizeRating(entry.rating, scale) };
    });
}

/**
 * Composite 0..100: shrunk platform scores, weighted by log review volume so a
 * single high-traffic platform cannot fully dominate the blend.
 */
export function computeCompositeScore(resort) {
  const platforms = platformBreakdown(resort);
  if (!platforms.length) return null; // not rated yet
  let weightedSum = 0;
  let weightTotal = 0;
  for (const { normalised, count } of platforms) {
    const weight = Math.log10(count + 10);
    weightedSum += shrink(normalised, count) * weight;
    weightTotal += weight;
  }
  return round1(clamp((weightedSum / weightTotal) * 100, 0, 100));
}

/**
 * Personal match 0..100 = 60 % quality + 40 % fit with the active preferences.
 * Without preferences it equals the composite score. Unrated resorts are
 * ranked on fit alone; unrated with no preferences → null.
 * @param {object} resort
 * @param {{zones:string[],priceTiers:number[],foodConcepts:string[],beachTypes:string[],guestProfiles:string[]}} prefs
 */
export function computeMatchScore(resort, prefs) {
  const fit = [];
  const tags = resort.decision_tags;
  if (prefs.beachTypes.length) fit.push(prefs.beachTypes.includes(tags.beach_type) ? 1 : 0);
  if (prefs.zones.length) fit.push(prefs.zones.includes(resort.zone) ? 1 : 0);
  if (prefs.foodConcepts.length) fit.push(prefs.foodConcepts.includes(resort.food_concept) ? 1 : 0);
  if (prefs.priceTiers.length) {
    if (resort.price_tier == null) fit.push(0);
    else fit.push(1 - Math.min(...prefs.priceTiers.map((tier) => Math.abs(tier - resort.price_tier))) / 3);
  }
  if (prefs.guestProfiles.length) {
    const hits = prefs.guestProfiles.filter((p) => tags.guest_profile.includes(p)).length;
    fit.push(hits / prefs.guestProfiles.length);
  }
  if (prefs.facilities?.length) {
    const facts = resort.research?.facts ?? {};
    fit.push(prefs.facilities.filter((k) => facts[k]?.v === true).length / prefs.facilities.length);
  }
  if (!fit.length) return resort.composite_score;
  const fitScore = fit.reduce((a, b) => a + b, 0) / fit.length;
  if (resort.composite_score == null) return round1(100 * fitScore);
  return round1(0.6 * resort.composite_score + 40 * fitScore);
}

/** Qualitative band for colour + label. */
export function scoreTone(score) {
  if (score == null) return { label: 'Not yet rated', tone: 'unrated' };
  if (score >= 85) return { label: 'Exceptional', tone: 'emerald' };
  if (score >= 75) return { label: 'Excellent', tone: 'teal' };
  if (score >= 65) return { label: 'Very good', tone: 'sky' };
  if (score >= 55) return { label: 'Good', tone: 'amber' };
  return { label: 'Mixed', tone: 'rose' };
}
