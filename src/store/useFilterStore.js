import { create } from 'zustand';
import Fuse from 'fuse.js';
import resortsMaster from '../data/resorts_master.json';
import meta from '../data/meta.json';
import { computeMatchScore } from '../scoring';
import { applyFreshness } from '../lib/freshness';
import { RENOVATED_FROM } from '../lib/constants';
import { emptyIntents, parseQuery } from './queryParser';

export const META = meta;
// Expired Google ratings are hidden at load time (see lib/freshness.js).
export const RESORTS = resortsMaster.map((r) => applyFreshness(r));
export const RESORTS_BY_ID = new Map(RESORTS.map((r) => [r.id, r]));

const fuse = new Fuse(RESORTS, {
  keys: [
    { name: 'name', weight: 0.6 },
    { name: 'zone', weight: 0.25 },
    { name: 'food_concept', weight: 0.15 },
  ],
  threshold: 0.38,
  ignoreLocation: true,
  includeScore: true,
});

const FILTER_KEYS = Object.keys(emptyIntents());

/** Union explicit chip filters with intents inferred from the query text. */
const mergeFilters = (explicit, inferred) =>
  Object.fromEntries(FILTER_KEYS.map((key) => [key, [...new Set([...explicit[key], ...inferred[key]])]]));

const fact = (r, key) => r.research?.facts?.[key];
export const lastRenovationYear = (r) => fact(r, 'renovation')?.v ?? fact(r, 'year_built')?.v ?? null;
const QUALITY = {
  researched: (r) => r.research != null,
  renovated: (r) => (lastRenovationYear(r) ?? 0) >= RENOVATED_FROM,
};

/**
 * OR within a group, AND across groups. Exceptions: facilities and quality are
 * AND (each is a requirement); airport = "within the largest selected km";
 * minRating = "at least the smallest selected threshold".
 */
function matchesFilters(resort, f) {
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

const totalReviews = (r) => (r.google_count ?? 0) + (r.hc_count ?? 0) + (r.ta_count ?? 0);
/** Descending numeric compare with nulls (unrated) always last. */
const descNullsLast = (a, b) => (a == null) - (b == null) || (b ?? 0) - (a ?? 0);
const SORTERS = {
  match: (a, b) => descNullsLast(a.match_score, b.match_score),
  score: (a, b) => descNullsLast(a.composite_score, b.composite_score),
  price: (a, b) => (a.price_tier == null) - (b.price_tier == null) || (a.price_tier ?? 0) - (b.price_tier ?? 0) || descNullsLast(a.composite_score, b.composite_score),
  popular: (a, b) => totalReviews(b) - totalReviews(a),
  airport: (a, b) => a.distances.airport_km - b.distances.airport_km,
  renovated: (a, b) => descNullsLast(lastRenovationYear(a), lastRenovationYear(b)),
};

/** Pure derivation: (query, filters, sortBy) → ranked results. Exported for tests. */
export function deriveResults({ query, filters, sortBy }) {
  const { intents, freeText } = parseQuery(query);
  const active = mergeFilters(filters, intents);

  // Fuse relevance 0 (perfect) … 1 (poor); null when no free text.
  const relevance = new Map(
    freeText ? fuse.search(freeText).map((hit) => [hit.item.id, hit.score ?? 0]) : [],
  );
  const pool = freeText ? RESORTS.filter((r) => relevance.has(r.id)) : RESORTS;

  const results = pool
    .filter((r) => matchesFilters(r, active))
    .map((r) => {
      const base = computeMatchScore(r, active);
      const textPenalty = freeText ? 1 - 0.5 * relevance.get(r.id) : 1;
      return { ...r, match_score: base == null ? null : Math.round(base * textPenalty * 10) / 10 };
    })
    .sort((a, b) => SORTERS[sortBy](a, b) || a.id.localeCompare(b.id));

  return { results, intents, freeText };
}

const INITIAL = { query: '', filters: emptyIntents(), sortBy: 'match' };

export const useFilterStore = create((set, get) => {
  /** Apply a patch to the inputs and recompute derived results in one update. */
  const update = (patch) => {
    const next = { ...get(), ...patch };
    set({ ...patch, ...deriveResults(next) });
  };

  return {
    ...INITIAL,
    ...deriveResults(INITIAL),
    selectedId: null,
    islandOpen: false,
    aboutOpen: false,

    setQuery: (query) => update({ query }),
    setSortBy: (sortBy) => update({ sortBy }),
    toggleFilter: (key, value) => {
      const current = get().filters[key];
      const nextValues = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      update({ filters: { ...get().filters, [key]: nextValues } });
    },
    resetFilters: () => update({ query: '', filters: emptyIntents() }),

    selectResort: (id) => set({ selectedId: id, islandOpen: false }),
    closeResort: () => set({ selectedId: null }),
    setIslandOpen: (islandOpen) => set({ islandOpen }),
    openAbout: () => set({ aboutOpen: true, islandOpen: false }),
    closeAbout: () => set({ aboutOpen: false }),
  };
});

/** Number of explicit chip filters + inferred intents (for the island badge). */
export const selectActiveFilterCount = (s) =>
  FILTER_KEYS.reduce((n, key) => n + new Set([...s.filters[key], ...s.intents[key]]).size, 0);

// Expose for Playwright assertions in dev only.
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__filterStore = useFilterStore;
