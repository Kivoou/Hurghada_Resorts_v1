/**
 * Facet counts and relaxers. A facet count answers "how many results would I
 * see with this chip on?" — computed by the same engine as the list, so the
 * number on a chip always equals the list length after tapping it.
 */
import { FILTER_GROUPS, filterValueLabel } from './catalog.js';

const withValue = (filters, key, value) => ({
  ...filters,
  [key]: filters[key].includes(value) ? filters[key] : [...filters[key], value],
});
const withoutValue = (filters, key, value) => ({ ...filters, [key]: filters[key].filter((v) => v !== value) });

/** { [groupKey]: { [value]: count } } — count of results if this option is (or stays) on. */
export function computeFacets(engine, { query, filters, onlyIds }) {
  const facets = {};
  for (const group of FILTER_GROUPS) {
    facets[group.key] = {};
    for (const { value } of group.options) {
      facets[group.key][value] = engine.count({ query, filters: withValue(filters, group.key, value), onlyIds });
    }
  }
  return facets;
}

/**
 * Relaxers for small or empty result sets: removing which single explicit
 * filter brings back the most resorts. Only suggestions that add results.
 */
export function computeRelaxers(engine, { query, filters, onlyIds }, current, limit = 3) {
  const out = [];
  for (const group of FILTER_GROUPS) {
    for (const value of filters[group.key]) {
      const n = engine.count({ query, filters: withoutValue(filters, group.key, value), onlyIds });
      if (n > current) out.push({ key: group.key, value, label: filterValueLabel(group.key, value), count: n });
    }
  }
  if (query.trim()) {
    const n = engine.count({ query: '', filters, onlyIds });
    if (n > current) out.push({ key: 'query', value: query, label: `“${query.trim()}”`, count: n });
  }
  if (onlyIds) {
    const n = engine.count({ query, filters, onlyIds: null });
    if (n > current) out.push({ key: 'shortlist', value: true, label: 'Shortlist only', count: n });
  }
  return out.sort((a, b) => b.count - a.count).slice(0, limit);
}
