/**
 * Shareable view state ⇄ URL search string. Pure; invariant I3:
 * parseViewState(serializeViewState(s)) deep-equals s for every valid s.
 */
import { FILTER_GROUPS, SORT_OPTIONS } from './catalog.js';
import { emptyIntents } from './queryParser.js';

export const VIEW_MODES = ['rows', 'table'];
const NUMERIC_KEYS = new Set(['priceTiers', 'airport', 'minRating']);
const VALID = Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, new Set(g.options.map((o) => String(o.value)))]));

export const defaultViewState = () => ({ query: '', filters: emptyIntents(), sortBy: 'match', viewMode: 'rows', selectedId: null, onlyShortlist: false });

export function serializeViewState(s) {
  const p = new URLSearchParams();
  if (s.query) p.set('q', s.query);
  for (const g of FILTER_GROUPS) {
    const values = s.filters[g.key];
    if (values.length) p.set(g.key, values.join(','));
  }
  if (s.sortBy !== 'match') p.set('sort', s.sortBy);
  if (s.viewMode !== 'rows') p.set('view', s.viewMode);
  if (s.onlyShortlist) p.set('saved', '1');
  if (s.selectedId) p.set('id', s.selectedId);
  const str = p.toString();
  return str ? `?${str}` : '';
}

/** Unknown keys and invalid values are dropped, never trusted. */
export function parseViewState(search, knownIds = null) {
  const p = new URLSearchParams(search);
  const s = defaultViewState();
  s.query = p.get('q') ?? '';
  for (const g of FILTER_GROUPS) {
    const raw = p.get(g.key);
    if (!raw) continue;
    s.filters[g.key] = [...new Set(raw.split(',').filter((v) => VALID[g.key].has(v)))]
      .map((v) => (NUMERIC_KEYS.has(g.key) ? Number(v) : v));
  }
  const sort = p.get('sort');
  if (sort && sort in SORT_OPTIONS) s.sortBy = sort;
  const view = p.get('view');
  if (view && VIEW_MODES.includes(view)) s.viewMode = view;
  s.onlyShortlist = p.get('saved') === '1';
  const id = p.get('id');
  if (id && (!knownIds || knownIds.has(id))) s.selectedId = id;
  return s;
}
