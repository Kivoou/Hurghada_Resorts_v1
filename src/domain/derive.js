/**
 * Result derivation: (query, filters, sortBy, onlyIds) → ranked results.
 * Pure and deterministic. Built once per dataset by createEngine(); the store
 * holds only inputs, never derived data (spec invariant I1).
 */
import Fuse from 'fuse.js';
import { computeMatchScore } from '../scoring.js';
import { RENOVATED_FROM } from './catalog.js';
import { emptyIntents, parseQuery } from './queryParser.js';

export const FILTER_KEYS = Object.keys(emptyIntents());

const fact = (r, key) => r.research?.facts?.[key];
export const lastRenovationYear = (r) => fact(r, 'renovation')?.v ?? fact(r, 'year_built')?.v ?? null;
export const totalReviews = (r) => (r.google_count ?? 0) + (r.hc_count ?? 0) + (r.ta_count ?? 0);

const QUALITY = {
  researched: (r) => r.research != null,
  renovated: (r) => (lastRenovationYear(r) ?? 0) >= RENOVATED_FROM,
};

/** Union explicit chip filters with intents inferred from the query text. */
export const mergeFilters = (explicit, inferred) =>
  Object.fromEntries(FILTER_KEYS.map((key) => [key, [...new Set([...explicit[key], ...inferred[key]])]]));

/**
 * OR within a group, AND across groups. Exceptions: facilities and quality are
 * AND (each is a requirement); airport = "within the largest selected km";
 * minRating = "at least the smallest selected threshold".
 */
export function matchesFilters(resort, f) {
  const tags = resort.decision_tags;
  if (f.facilities.length && !f.facilities.every((k) => fact(resort, k)?.v === true)) return false;
  if (f.seaEntry.length && !f.seaEntry.includes(fact(resort, 'sea_entry')?.v)) return false;
  if (f.airport.length && !(resort.distances.airport_km <= Math.max(...f.airport))) return false;
  if (f.minRating.length && !(resort.composite_score != null && resort.composite_score >= Math.min(...f.minRating))) return false;
  if (f.quality.length && !f.quality.every((q) => QUALITY[q](resort))) return false;
  if (f.zones.length && !f.zones.includes(resort.zone)) return false;
  if (f.priceTiers.length && !f.priceTiers.includes(resort.price_tier)) return false;
  if (f.foodConcepts.length && !f.foodConcepts.includes(resort.food_concept)) return false;
  if (f.beachTypes.length && !f.beachTypes.includes(tags.beach_type)) return false;
  if (f.guestProfiles.length && !f.guestProfiles.some((p) => tags.guest_profile.includes(p))) return false;
  return true;
}

/** Descending numeric compare with nulls (unrated) always last. */
const descNullsLast = (a, b) => (a == null) - (b == null) || (b ?? 0) - (a ?? 0);
export const SORTERS = {
  match: (a, b) => descNullsLast(a.match_score, b.match_score),
  score: (a, b) => descNullsLast(a.composite_score, b.composite_score),
  price: (a, b) => (a.price_tier == null) - (b.price_tier == null) || (a.price_tier ?? 0) - (b.price_tier ?? 0) || descNullsLast(a.composite_score, b.composite_score),
  popular: (a, b) => totalReviews(b) - totalReviews(a),
  airport: (a, b) => a.distances.airport_km - b.distances.airport_km,
  renovated: (a, b) => descNullsLast(lastRenovationYear(a), lastRenovationYear(b)),
};

/** Build a derivation engine bound to one dataset (Fuse index built once). */
export function createEngine(resorts) {
  const fuse = new Fuse(resorts, {
    keys: [
      { name: 'name', weight: 0.6 },
      { name: 'zone', weight: 0.25 },
      { name: 'food_concept', weight: 0.15 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
    includeScore: true,
  });

  /** Text stage: parsed intents + candidate pool with Fuse relevance. Memoised on the query string. */
  let lastQuery = null;
  let lastText = null;
  const textStage = (query) => {
    if (query === lastQuery) return lastText;
    const { intents, freeText } = parseQuery(query);
    const relevance = new Map(freeText ? fuse.search(freeText).map((hit) => [hit.item.id, hit.score ?? 0]) : []);
    const pool = freeText ? resorts.filter((r) => relevance.has(r.id)) : resorts;
    lastQuery = query;
    lastText = { intents, freeText, relevance, pool };
    return lastText;
  };

  /** Count-only pass (facets, relaxers): no scoring or sorting. */
  const count = ({ query, filters, onlyIds }) => {
    const { intents, pool } = textStage(query);
    const active = mergeFilters(filters, intents);
    let n = 0;
    for (const r of pool) if ((!onlyIds || onlyIds.has(r.id)) && matchesFilters(r, active)) n += 1;
    return n;
  };

  const derive = ({ query, filters, sortBy, onlyIds = null }) => {
    const { intents, freeText, relevance, pool } = textStage(query);
    const active = mergeFilters(filters, intents);
    const results = pool
      .filter((r) => (!onlyIds || onlyIds.has(r.id)) && matchesFilters(r, active))
      .map((r) => {
        const base = computeMatchScore(r, active);
        const textPenalty = freeText ? 1 - 0.5 * relevance.get(r.id) : 1;
        return { ...r, match_score: base == null ? null : Math.round(base * textPenalty * 10) / 10 };
      })
      .sort((a, b) => SORTERS[sortBy](a, b) || a.id.localeCompare(b.id));
    return { results, intents, freeText, active };
  };

  return { derive, count };
}
