/**
 * Data-quality rules — pure functions, no I/O (tested in workflows/dq.test.mjs).
 *
 * Hard rules (any violation fails `npm run data` / CI):
 *   identity      unique ids and OSM refs; pinned list ↔ dataset is a bijection with the same OSM refs
 *   referential   every keyed side file points at a live resort; removed resorts are not live
 *   uniqueness    one Tripadvisor listing / Google place / HolidayCheck page per resort
 *   validity      ratings inside each platform's scale; counts are non-negative integers; rating ⇔ count
 *   lineage       every rating has its fetch evidence (time / page URL)
 *   reproducible  composite_score equals the scoring model applied to the stored inputs
 *   catalogue     every data file is registered in lib/registry.mjs
 *
 * Soft metrics (reported in docs/generated/DATA_QUALITY.md, tracked against targets, never fail):
 *   completeness, cross-platform agreement, disagreement outliers, thin ratings, evidence grading.
 */
import { PLATFORM_SCALES, normalizeRating, computeCompositeScore } from '../../src/scoring.js';

export const PLATFORMS = ['ta', 'hc', 'google'];
export const THIN_REVIEWS = 20;
export const OUTLIER_SPREAD = 0.25; // normalised 0..1 gap between two platforms
export const OUTLIER_MIN_REVIEWS = 100;

/**
 * @param {object} d  { master, pinned, ratings, removed, excluded, idKeyed: {name: obj}, refKeyed: {name: obj} }
 * @returns {{rule:string, msg:string}[]} hard-rule violations
 */
export function hardRuleViolations(d) {
  const out = [];
  const v = (rule, msg) => out.push({ rule, msg });
  const ids = new Set(d.master.map((r) => r.id));
  const refs = new Set(d.master.map((r) => r.osm_ref));
  const refOf = Object.fromEntries(d.master.map((r) => [r.id, r.osm_ref]));

  // identity
  if (ids.size !== d.master.length) v('identity', 'duplicate resort id');
  if (refs.size !== d.master.length) v('identity', 'duplicate osm_ref');
  const pinnedIds = new Set(d.pinned.map((p) => p.id));
  for (const p of d.pinned) {
    if (!ids.has(p.id)) v('identity', `${p.id} is pinned but not in the dataset`);
    else if (refOf[p.id] !== p.osm_ref) v('identity', `${p.id} osm_ref differs: pinned ${p.osm_ref}, dataset ${refOf[p.id]}`);
  }
  for (const id of ids) if (!pinnedIds.has(id)) v('identity', `${id} is in the dataset but not pinned`);

  // referential
  for (const [name, obj] of Object.entries(d.idKeyed)) {
    for (const k of Object.keys(obj ?? {})) if (!k.startsWith('_') && !ids.has(k)) v('referential', `${name}: orphan key ${k}`);
  }
  for (const [name, obj] of Object.entries(d.refKeyed)) {
    for (const k of Object.keys(obj ?? {})) if (!refs.has(k)) v('referential', `${name}: orphan OSM ref ${k}`);
  }
  for (const x of [...d.removed, ...d.excluded]) {
    if (ids.has(x.id)) v('referential', `removed resort ${x.id} is live again`);
    if (refs.has(x.osm_ref)) v('referential', `removed OSM element ${x.osm_ref} is live again (${x.id})`);
  }

  // uniqueness of platform identities
  const unique = (label, get) => {
    const seen = new Map();
    for (const r of d.master) {
      const key = get(r);
      if (key == null) continue;
      if (seen.has(key)) v('uniqueness', `${label} ${key} used by ${seen.get(key)} and ${r.id}`);
      else seen.set(key, r.id);
    }
  };
  unique('Tripadvisor listing', (r) => d.ratings[r.id]?.ta?.location_id);
  unique('Google place', (r) => d.ratings[r.id]?.google?.place_id);
  unique('HolidayCheck page', (r) => r.hc_detail?.url);

  for (const r of d.master) {
    // validity
    for (const p of PLATFORMS) {
      const rating = r[`${p}_rating`];
      const count = r[`${p}_count`];
      const { min, max } = PLATFORM_SCALES[p];
      if (rating != null && !(typeof rating === 'number' && rating >= min && rating <= max)) v('validity', `${r.id} ${p}_rating ${rating} outside ${min}–${max}`);
      if (count != null && !(Number.isInteger(count) && count >= 0)) v('validity', `${r.id} ${p}_count ${count} is not a non-negative integer`);
      if ((rating == null) !== (count == null)) v('validity', `${r.id} ${p}: rating and count must both be present or both be null`);
    }
    if (r.composite_score != null && !(r.composite_score >= 0 && r.composite_score <= 100)) v('validity', `${r.id} composite_score ${r.composite_score} outside 0–100`);
    // lineage
    if (r.google_rating != null && !r.google_fetched_at) v('lineage', `${r.id} Google rating without fetch time`);
    if (r.ta_rating != null && !d.ratings[r.id]?.ta?.fetched_at) v('lineage', `${r.id} Tripadvisor rating without fetch time in ratings.json`);
    if (r.hc_rating != null && !r.hc_detail?.url) v('lineage', `${r.id} HolidayCheck rating without page URL`);
    // reproducibility
    const input = { ...r };
    for (const p of r.match_unverified ?? []) { input[`${p}_rating`] = null; input[`${p}_count`] = null; }
    const expected = computeCompositeScore(input);
    if (expected !== r.composite_score) v('reproducible', `${r.id} composite_score ${r.composite_score} ≠ model ${expected}`);
  }
  return out;
}

/** Files under the data folders that are not declared in the registry. */
export function unregisteredFiles(files, registry) {
  const declared = registry.map((f) => f.path);
  return files.filter((f) => !declared.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
}

const pearson = (xs, ys) => {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0; let sx = 0; let sy = 0;
  for (let i = 0; i < n; i += 1) { sxy += (xs[i] - mx) * (ys[i] - my); sx += (xs[i] - mx) ** 2; sy += (ys[i] - my) ** 2; }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : null;
};

/** Normalised 0..1 rating of one platform, or null. */
export const norm = (r, p) => (r[`${p}_rating`] == null ? null : normalizeRating(r[`${p}_rating`], PLATFORM_SCALES[p]));

/** Pairwise agreement between platforms (resorts with ≥ 50 reviews on both). */
export function platformAgreement(master) {
  const pairs = [['ta', 'hc'], ['ta', 'google'], ['hc', 'google']];
  return pairs.map(([a, b]) => {
    const rs = master.filter((r) => norm(r, a) != null && norm(r, b) != null && r[`${a}_count`] >= 50 && r[`${b}_count`] >= 50
      && !(r.match_unverified ?? []).some((p) => p === a || p === b));
    const c = pearson(rs.map((r) => norm(r, a)), rs.map((r) => norm(r, b)));
    return { pair: `${a}–${b}`, n: rs.length, pearson: c == null ? null : Math.round(c * 1000) / 1000 };
  });
}

/** Resorts where two well-reviewed platforms disagree strongly: candidates for a wrong-hotel match. */
export function disagreementOutliers(master) {
  const out = [];
  for (const r of master) {
    const vals = PLATFORMS
      .filter((p) => norm(r, p) != null && r[`${p}_count`] >= OUTLIER_MIN_REVIEWS && !(r.match_unverified ?? []).includes(p))
      .map((p) => ({ p, n: norm(r, p), rating: r[`${p}_rating`], count: r[`${p}_count`] }));
    if (vals.length < 2) continue;
    const hi = vals.reduce((a, b) => (b.n > a.n ? b : a));
    const lo = vals.reduce((a, b) => (b.n < a.n ? b : a));
    const spread = Math.round((hi.n - lo.n) * 100) / 100;
    if (spread >= OUTLIER_SPREAD) out.push({ id: r.id, name: r.name, spread, detail: vals.map((x) => `${x.p} ${x.rating} (${x.count})`).join(' · ') });
  }
  return out.sort((a, b) => b.spread - a.spread || a.id.localeCompare(b.id));
}

/** Platform values resting on fewer than THIN_REVIEWS reviews. */
export function thinRatings(master) {
  const out = [];
  for (const r of master) for (const p of PLATFORMS) {
    const c = r[`${p}_count`];
    if (c != null && c < THIN_REVIEWS) out.push({ id: r.id, platform: p, count: c });
  }
  return out;
}

/** Completeness of a predicate over the dataset. */
export const share = (master, pred) => ({ n: master.filter(pred).length, of: master.length });
