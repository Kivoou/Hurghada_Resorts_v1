/**
 * viewSlice + uiSlice. Holds inputs only; results, facets and relaxers are
 * derived synchronously on every input change by the domain engine
 * (≈1 ms for 100 resorts, see domain.test.mjs budget test).
 */
import { create } from 'zustand';
import { getDataset } from '../data/dataset.js';
import { createEngine } from '../domain/derive.js';
import { computeFacets, computeRelaxers } from '../domain/facets.js';
import { FILTER_KEYS } from '../domain/derive.js';
import { emptyIntents } from '../domain/queryParser.js';
import { useCollections } from './useCollections.js';

const { resorts, meta, byId } = getDataset();
export const META = meta;
export const RESORTS = resorts;
export const RESORTS_BY_ID = byId;
const engine = createEngine(RESORTS);

const shortlistIds = (on) => (on ? new Set(useCollections.getState().shortlist) : null);

/** Pure derivation of everything the views read. */
function derive(inputs) {
  const onlyIds = shortlistIds(inputs.onlyShortlist);
  const args = { query: inputs.query, filters: inputs.filters, sortBy: inputs.sortBy, onlyIds };
  const { results, intents, freeText, active } = engine.derive(args);
  const facets = computeFacets(engine, args);
  const relaxers = results.length <= 3 ? computeRelaxers(engine, args, results.length) : [];
  return { results, intents, freeText, active, facets, relaxers };
}

export const INITIAL_VIEW = { query: '', filters: emptyIntents(), sortBy: 'match', viewMode: 'rows', onlyShortlist: false };

export const useFilterStore = create((set, get) => {
  /** Apply a patch to the inputs and recompute derived data in one update. */
  const update = (patch) => set({ ...patch, ...derive({ ...get(), ...patch }) });

  return {
    ...INITIAL_VIEW,
    ...derive(INITIAL_VIEW),
    selectedId: null,
    hoverId: null,
    panelOpen: false,
    aboutOpen: false,
    compareOpen: false,
    explore: false,
    /** Last transaction: views pick motion + feedback from it (SwiftUI Transaction mirror). */
    transaction: { animation: 'none', feedback: null },

    setQuery: (query) => update({ query, transaction: { animation: 'snappy', feedback: null } }),
    setSortBy: (sortBy) => update({ sortBy, transaction: { animation: 'soft', feedback: 'selection' } }),
    setViewMode: (viewMode) => set({ viewMode, transaction: { animation: 'soft', feedback: 'selection' } }),
    toggleFilter: (key, value) => {
      const current = get().filters[key];
      const nextValues = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      update({ filters: { ...get().filters, [key]: nextValues }, transaction: { animation: 'snappy', feedback: 'selection' } });
    },
    removeFilter: (key, value) => {
      if (key === 'query') return update({ query: '' });
      if (key === 'shortlist') return update({ onlyShortlist: false });
      return update({ filters: { ...get().filters, [key]: get().filters[key].filter((v) => v !== value) } });
    },
    setOnlyShortlist: (onlyShortlist) => update({ onlyShortlist, transaction: { animation: 'soft', feedback: 'selection' } }),
    /** Recompute when the shortlist changes while "shortlist only" is on. */
    refresh: () => update({}),
    resetFilters: () => update({ query: '', filters: emptyIntents(), onlyShortlist: false, transaction: { animation: 'soft', feedback: 'impactMedium' } }),
    /** Restore a full view state (URL / back gesture). */
    applyViewState: (s) => {
      update({ query: s.query, filters: s.filters, sortBy: s.sortBy, viewMode: s.viewMode, onlyShortlist: s.onlyShortlist });
      set({ selectedId: s.selectedId });
    },

    selectResort: (id) => {
      set({ selectedId: id, panelOpen: false, transaction: { animation: 'soft', feedback: 'impactLight' } });
      if (id) useCollections.getState().addRecent(id);
    },
    closeResort: () => set({ selectedId: null }),
    /** Step through the current results (detail ‹ › buttons). */
    stepResort: (dir) => {
      const { results, selectedId } = get();
      const i = results.findIndex((r) => r.id === selectedId);
      if (i < 0 || !results.length) return;
      const next = results[(i + dir + results.length) % results.length];
      set({ selectedId: next.id });
    },
    setHoverId: (hoverId) => get().hoverId !== hoverId && set({ hoverId }),
    setPanelOpen: (panelOpen) => set({ panelOpen }),
    openAbout: () => set({ aboutOpen: true, panelOpen: false }),
    closeAbout: () => set({ aboutOpen: false }),
    setCompareOpen: (compareOpen) => set({ compareOpen, panelOpen: false }),
    setExplore: (explore) => set({ explore }),
  };
});

// Keep "shortlist only" results in sync with shortlist edits.
useCollections.subscribe((s, prev) => {
  if (s.shortlist !== prev.shortlist && useFilterStore.getState().onlyShortlist) useFilterStore.getState().refresh();
});

/** Number of explicit chip filters + inferred intents (bar badge). */
export const selectActiveFilterCount = (s) =>
  FILTER_KEYS.reduce((n, key) => n + new Set([...s.filters[key], ...s.intents[key]]).size, 0) + (s.onlyShortlist ? 1 : 0);

// Expose for Playwright assertions in dev only.
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__filterStore = useFilterStore;
