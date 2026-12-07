import { create } from 'zustand';
import Fuse from 'fuse.js';
import resortsMaster from '../data/resorts_master.json';
import { computeMatchScore } from '../scoring';
import { emptyIntents, parseQuery } from './queryParser';

export const RESORTS = resortsMaster;
export const RESORTS_BY_ID = new Map(resortsMaster.map((r) => [r.id, r]));

const fuse = new Fuse(resortsMaster, {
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

/** OR within a group, AND across groups. */
function matchesFilters(resort, f) {
  const tags = resort.decision_tags;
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
};

/** Pure derivation: (query, filters, sortBy) → ranked results. Exported for tests. */
export function deriveResults({ query, filters, sortBy }) {
  const { intents, freeText } = parseQuery(query);
  const active = mergeFilters(filters, intents);

  // Fuse relevance 0 (perfect) … 1 (poor); null when no free text.
  const relevance = new Map(
    freeText ? fuse.search(freeText).map((hit) => [hit.item.id, hit.score ?? 0]) : [],
  );
  const pool = freeText ? resortsMaster.filter((r) => relevance.has(r.id)) : resortsMaster;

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
  };
});

/** Number of explicit chip filters + inferred intents (for the island badge). */
export const selectActiveFilterCount = (s) =>
  FILTER_KEYS.reduce((n, key) => n + new Set([...s.filters[key], ...s.intents[key]]).size, 0);

// Expose for Playwright assertions in dev only.
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__filterStore = useFilterStore;
