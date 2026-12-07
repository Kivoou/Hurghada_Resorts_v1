/**
 * Insight derivations for the dashboard widgets. Every number here is counted
 * from the data; nothing is estimated or interpolated.
 */
import { ZONES } from './catalog.js';

/** Four data-completeness segments: tags · facts · guest reviews · ratings. */
export function completeness(resort) {
  const segments = {
    tags: resort.tags_confidence !== 'untagged',
    facts: Object.keys(resort.research?.facts ?? {}).length > 0,
    reviews: (resort.research?.upsides?.length ?? 0) + (resort.research?.downsides?.length ?? 0) > 0,
    ratings: resort.composite_score != null,
  };
  return { segments, filled: Object.values(segments).filter(Boolean).length };
}

/** Every evidence level attached to a resort (core tags + researched facts). */
export function evidenceLevels(resort) {
  const levels = Object.values(resort.levels ?? {}).filter(Boolean);
  for (const f of Object.values(resort.research?.facts ?? {})) if (f?.lvl) levels.push(f.lvl);
  return levels;
}

export function evidenceDistribution(resorts) {
  const dist = { A: 0, B: 0, C: 0, E: 0, X: 0 };
  for (const r of resorts) for (const lvl of evidenceLevels(r)) if (lvl in dist) dist[lvl] += 1;
  return dist;
}

export function zoneDistribution(resorts) {
  const counts = Object.fromEntries(ZONES.map((z) => [z, 0]));
  for (const r of resorts) if (r.zone in counts) counts[r.zone] += 1;
  return ZONES.map((zone) => ({ zone, count: counts[zone] }));
}

/** Summary numbers for the overview widget. */
export function summary(resorts) {
  const rated = resorts.filter((r) => r.composite_score != null).length;
  const tagged = resorts.filter((r) => r.tags_confidence !== 'untagged').length;
  const researched = resorts.filter((r) => r.research).length;
  const matches = resorts.map((r) => r.match_score).filter((v) => v != null).sort((a, b) => a - b);
  const median = matches.length ? matches[Math.floor(matches.length / 2)] : null;
  return { total: resorts.length, rated, tagged, researched, medianMatch: median };
}

/** Distinct dates in the data — the freshness timeline only exists with ≥ 2 of them. */
export function freshnessDates(resorts) {
  const dates = new Set();
  for (const r of resorts) {
    if (r.research?.checked_at) dates.add(r.research.checked_at);
    if (r.ratings_updated) dates.add(String(r.ratings_updated).slice(0, 10));
  }
  return [...dates].sort();
}
