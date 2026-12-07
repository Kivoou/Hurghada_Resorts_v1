/**
 * URL ⇄ viewSlice adapter. Shareable state lives in the query string; opening
 * a resort pushes a history entry so the back gesture closes it.
 */
import { useEffect } from 'react';
import { parseViewState, serializeViewState } from '../domain/viewState.js';
import { RESORTS_BY_ID, useFilterStore } from '../store/useFilterStore.js';

const KNOWN = new Set(RESORTS_BY_ID.keys());
const urlFor = (s) => `${location.pathname}${serializeViewState(s)}${location.hash}`;

export function useUrlSync() {
  useEffect(() => {
    const store = useFilterStore;
    // 1 · Initial state from the address bar (deep links).
    if (location.search) store.getState().applyViewState(parseViewState(location.search, KNOWN));

    let fromPop = false;
    let timer = null;

    // 2 · Store → URL.
    const unsubscribe = store.subscribe((s, prev) => {
      if (fromPop) return;
      const opened = s.selectedId && s.selectedId !== prev.selectedId;
      const closed = !s.selectedId && prev.selectedId;
      if (opened && !prev.selectedId) {
        // Flush any pending filter write into the current entry, so "back" lands on fresh state.
        clearTimeout(timer);
        history.replaceState(history.state, '', urlFor({ ...s, selectedId: null }));
        history.pushState({ sheet: s.selectedId }, '', urlFor(s));
      } else if (closed && history.state?.sheet) {
        history.back(); // popstate below re-applies the URL without the id
      } else if (opened || closed) {
        history.replaceState(history.state, '', urlFor(s));
      } else if (s.query !== prev.query || s.filters !== prev.filters || s.sortBy !== prev.sortBy || s.viewMode !== prev.viewMode || s.onlyShortlist !== prev.onlyShortlist) {
        clearTimeout(timer);
        timer = setTimeout(() => history.replaceState(history.state, '', urlFor(store.getState())), 250);
      }
    });

    // 3 · Back / forward → store.
    const onPop = () => {
      fromPop = true;
      store.getState().applyViewState(parseViewState(location.search, KNOWN));
      fromPop = false;
    };
    window.addEventListener('popstate', onPop);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
    };
  }, []);
}
