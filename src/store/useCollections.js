/**
 * collectionsSlice: shortlist, compare tray and recently viewed.
 * Optimistic: state changes first, persistence follows; a failed write rolls
 * back and says so (degradation row D8).
 */
import { create } from 'zustand';
import { readJSON, writeJSON } from '../adapters/storage.js';
import { MAX_COMPARE } from '../domain/compare.js';
import { getDataset } from '../data/dataset.js';
import { useToasts } from './useToasts.js';

const KEY = 'collections';
const EMPTY = { shortlist: [], compare: [], recents: [] };
const isIdList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const valid = (v) => v && isIdList(v.shortlist) && isIdList(v.compare) && isIdList(v.recents);

function load() {
  const { byId } = getDataset();
  const { value, corrupt } = readJSON(KEY, EMPTY, valid);
  // Drop ids that no longer exist after a data refresh.
  const keep = (list) => list.filter((id) => byId.has(id));
  return { value: { shortlist: keep(value.shortlist), compare: keep(value.compare).slice(0, MAX_COMPARE), recents: keep(value.recents) }, corrupt };
}

const nameOf = (id) => getDataset().byId.get(id)?.name ?? 'Resort';

export const useCollections = create((set, get) => {
  const initial = load();
  if (initial.corrupt) queueMicrotask(() => useToasts.getState().show({ message: 'Saved lists were unreadable and have been reset.' }));

  /** Apply a patch optimistically; roll back if storage refuses it. */
  const commit = (patch, undoPatch, message) => {
    const before = { shortlist: get().shortlist, compare: get().compare, recents: get().recents };
    set(patch);
    const next = { shortlist: get().shortlist, compare: get().compare, recents: get().recents };
    if (!writeJSON(KEY, next)) {
      set(before);
      useToasts.getState().show({ message: 'Couldn’t save on this device. Storage is full.', tone: 'error' });
      return false;
    }
    if (message) {
      useToasts.getState().show({
        message,
        action: undoPatch ? { label: 'Undo', run: () => commit(undoPatch, null, null) } : null,
      });
    }
    return true;
  };

  return {
    ...initial.value,
    pulse: null, // { kind, at } — drives the success/warning feedback animation

    toggleShortlist: (id) => {
      const has = get().shortlist.includes(id);
      const next = has ? get().shortlist.filter((x) => x !== id) : [id, ...get().shortlist];
      set({ pulse: { kind: has ? 'remove' : 'shortlist', at: Date.now() } });
      return commit({ shortlist: next }, { shortlist: get().shortlist }, has ? `Removed ${nameOf(id)} from shortlist` : null);
    },

    toggleCompare: (id) => {
      const list = get().compare;
      if (list.includes(id)) return commit({ compare: list.filter((x) => x !== id) }, { compare: list }, `Removed ${nameOf(id)} from compare`);
      if (list.length >= MAX_COMPARE) {
        set({ pulse: { kind: 'warning', at: Date.now() } });
        useToasts.getState().show({ message: `Compare holds ${MAX_COMPARE} resorts. Remove one first.`, tone: 'warning' });
        return false;
      }
      set({ pulse: { kind: 'compare', at: Date.now() } });
      return commit({ compare: [...list, id] }, null, null);
    },

    clearCompare: () => commit({ compare: [] }, { compare: get().compare }, 'Compare cleared'),

    addRecent: (id) => {
      const next = [id, ...get().recents.filter((x) => x !== id)].slice(0, 10);
      set({ recents: next });
      writeJSON(KEY, { shortlist: get().shortlist, compare: get().compare, recents: next });
    },
  };
});
