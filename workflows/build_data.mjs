#!/usr/bin/env node
/**
 * Build src/data/resorts_master.json, src/data/meta.json, docs/generated/SELECTION.md, docs/generated/COVERAGE.md.
 *
 *   1. Rule-based selection from the OSM snapshot            (select_resorts.mjs)
 *   2. List is FROZEN by workflows/pinned.json: ids are stable, removals need an edit
 *   3. Curated tags overlay                                  (workflows/curated_tags.json)
 *   4. Research records (evidence-levelled facts)            (workflows/research/*.json)
 *   5. Ratings: Google fetch (workflows/ratings.json), researched TA/HC at level A/B
 *   6. Schema + research validation — any error → exit 1
 *
 * Unknown values stay null. Level C/X facts never enter the score.
 * Usage: node workflows/build_data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { computeCompositeScore } from '../src/scoring.js';
import { validate } from './lib/validate.mjs';
import { distancesFor, estimatePriceTier, isDone, validateRecord } from './lib/research.mjs';
import { sharesDistinctiveWord } from './lib/names.mjs';
import { taDetail } from './lib/ta_detail.mjs';
import { RULES, loadSnapshot, normaliseName, selectResorts, zoneFor } from './select_resorts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.join(ROOT, p);
const readJson = (p, fallback) => (fs.existsSync(rel(p)) ? JSON.parse(fs.readFileSync(rel(p), 'utf8')) : fallback);

const schema = readJson('schema/resort.schema.json');
const pinned = readJson('workflows/pinned.json', []);
const curated = readJson('workflows/curated_tags.json', []);
const fetched = readJson('workflows/ratings.json', {});
const holidayCheck = readJson('workflows/holidaycheck_manual.json', {});
const matchReview = readJson('workflows/match_review.json', {});
// One-line headlines (≤ 18 chars) for guest points, written per phrase; the full text stays in `t`.
const shortPhrases = readJson('workflows/short_phrases.json', {});
const withShort = (list) => (list ?? []).map((x) => (shortPhrases[x.t] ? { ...x, s: shortPhrases[x.t] } : x));
/** Drop utm_* tracking parameters from a URL; null stays null. */
const stripTracking = (u) => {
  if (!u) return null;
  try { const x = new URL(u); [...x.searchParams.keys()].filter((k) => k.startsWith('utm_')).forEach((k) => x.searchParams.delete(k)); return x.toString(); } catch { return null; }
};


// ---- research records (all workflows/research/*.json, keyed by OSM element)
const researchDir = rel('workflows/research');
const research = {};
const problems = [];
for (const file of fs.existsSync(researchDir) ? fs.readdirSync(researchDir).filter((f) => f.endsWith('.json')).sort() : []) {
  for (const [ref, record] of Object.entries(JSON.parse(fs.readFileSync(path.join(researchDir, file), 'utf8')))) {
    if (research[ref]) problems.push(`${ref}: present in more than one research file (${file})`);
    research[ref] = record;
  }
}

// ---- curated overlay (exact OSM match first, then nearby + shared name word)
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos((27 * Math.PI) / 180));
const insideBounds = (pt, b, pad = 0.0005) => b && pt.lat >= b.south - pad && pt.lat <= b.north + pad && pt.lng >= b.west - pad && pt.lng <= b.east + pad;
const nearbyCurated = (resort, used) => curated
  .filter((c) => !used.has(c) && ((insideBounds(c.geo, resort.bounds) || metres(c.geo, resort.center) <= 150) && sharesDistinctiveWord(c.name, resort.name)))
  .sort((a, b) => metres(a.geo, resort.center) - metres(b.geo, resort.center))[0] ?? null;

// ---- build
const snapshot = loadSnapshot();
const { selected, steps, zoneCandidates, all } = selectResorts(snapshot);
const selectedByRef = new Map(selected.map((s) => [s.osm_ref, s]));
const allByRef = new Map(all.map((h) => [h.osm_ref, h]));

// Frozen list. Each pinned resort resolves, in order, to:
//  1. the same OSM element, selected by the rules;
//  2. the same element, no longer passing the rules: kept and flagged for review;
//  3. a RE-MAPPED element (OSM ids change when mappers redraw a site): same name within 300 m;
//  4. nothing: error, a person decides whether to remove it.
// Research is keyed by the pinned (original) ref, so it survives re-mapping.
const keptPinned = [];
const remapped = [];
const entryFor = new Map(); // pinned osm_ref → selection entry
for (const p of pinned) {
  let s = selectedByRef.get(p.osm_ref);
  if (!s) {
    let h = allByRef.get(p.osm_ref);
    if (!h && p.geo) {
      h = all.find((c) => c.name && normaliseName(c.name) === normaliseName(p.name) && metres(c.center, p.geo) <= 300) ?? null;
      if (h) remapped.push(`${p.id} ${p.name}: ${p.osm_ref} → ${h.osm_ref}`);
    }
    if (!h) { problems.push(`pinned resort ${p.id} ${p.name} (${p.osm_ref}) is no longer in the OSM snapshot: decide whether to remove it from pinned.json`); continue; }
    s = selectedByRef.get(h.osm_ref);
    if (!s) {
      s = { ...h, name: h.name ?? p.name, zone: zoneFor(h.center.lat), zoneRank: null, overallRank: null, selectedBy: 'pinned' };
      zoneCandidates[s.zone] ??= 1;
      keptPinned.push(`${p.id} ${p.name}`);
    }
  }
  entryFor.set(p.osm_ref, s);
}
const finalEntries = [...entryFor.values()];
const resolvedRefs = new Set(finalEntries.map((s) => s.osm_ref));
const excludedRefs = new Set(readJson('workflows/excluded.json', []).map((e) => e.osm_ref)); // removed on purpose (workflows/removed_resorts.json)
const newCandidates = selected.filter((s) => !resolvedRefs.has(s.osm_ref) && !excludedRefs.has(s.osm_ref));

const used = new Set();
const tagsFor = new Map();
for (const s of finalEntries) {
  const exact = curated.find((c) => !used.has(c) && c.osm_ref === s.osm_ref);
  if (exact) { used.add(exact); tagsFor.set(s.osm_ref, exact); }
}
for (const s of finalEntries) {
  if (tagsFor.has(s.osm_ref)) continue;
  const near = nearbyCurated(s, used);
  if (near) { used.add(near); tagsFor.set(s.osm_ref, near); }
}

const TAG_KEYS = ['price_tier', 'food_concept', 'beach_type', 'guest_profile'];
const RESEARCH_KEY = { price_tier: 'price_tier', food_concept: 'board', beach_type: 'beach_type', guest_profile: 'guest_profile' };

/** Effective tag value + evidence level: research wins; curated is B if cited, else C. */
function tag(key, cur, fact) {
  if (fact && fact.lvl !== undefined) return { v: fact.v, lvl: fact.lvl };
  const value = key === 'guest_profile' ? cur?.decision_tags?.guest_profile : key === 'beach_type' ? cur?.decision_tags?.beach_type : cur?.[key];
  const has = key === 'guest_profile' ? value?.length : value != null;
  if (!has) return { v: key === 'guest_profile' ? [] : null, lvl: null };
  return { v: value, lvl: cur.sources.some((s) => s.field === key) ? 'B' : 'C' };
}

function ratingsFor(id, ref, record) {
  const g = fetched[id]?.google;
  const ta = fetched[id]?.ta; // Tripadvisor Content API result (name + distance verified at fetch time)
  const h = holidayCheck[ref];
  const f = record?.facts ?? {};
  const scored = (k) => (f[k] && ['A', 'B'].includes(f[k].lvl) ? f[k] : null);
  const hc = scored('hc') ?? (h ? { v: h, at: h.checked_at } : null);
  const ratings = {
    google_rating: g?.rating ?? null, google_count: g?.count ?? null,
    hc_rating: hc?.v.rating ?? null, hc_count: hc?.v.count ?? null,
    ta_rating: ta?.rating ?? null, ta_count: ta?.count ?? null,
  };
  // doubtful matches stay visible but are left out of the score (workflows/match_review.json)
  const unverified = (matchReview[id]?.platforms ?? []).filter((k) => ratings[`${k}_rating`] != null);
  const scoreInput = { ...ratings };
  for (const k of unverified) { scoreInput[`${k}_rating`] = null; scoreInput[`${k}_count`] = null; }
  const present = [g, ta, hc].filter(Boolean).length;
  const dates = [g?.fetched_at, ta?.fetched_at, hc && (hc.at ?? record?.checked_at ?? h?.checked_at)].filter(Boolean).sort();
  return {
    ...ratings,
    google_fetched_at: g?.fetched_at ?? null,
    google_url: g?.maps_url ?? null,
    hc_detail: hc?.v.detail ? { url: hc.v.url ?? null, recommend_pct: hc.v.recommend_pct ?? null, stars: hc.v.stars ?? null, ...hc.v.detail, scraped_at: hc.v.checked_at ?? null } : null,
    ...taDetail(ta),
    match_unverified: unverified,
    composite_score: computeCompositeScore(scoreInput),
    ratings_status: present === 0 ? 'pending' : present === 3 ? 'complete' : 'partial',
    ratings_updated: dates.length ? dates.at(-1).slice(0, 10) : null,
  };
}

const resorts = pinned.flatMap((p) => {
  const s = entryFor.get(p.osm_ref);
  if (!s) return [];
  const cur = tagsFor.get(s.osm_ref) ?? null;
  const record = research[p.osm_ref] ?? null;
  const facts = { ...(record?.facts ?? {}) };
  const t = Object.fromEntries(TAG_KEYS.map((k) => [k, tag(k, cur, facts[RESEARCH_KEY[k]])]));
  // No sourced price tier: estimate from OSM stars (level E = shown as "Estimate", never in a score).
  if (t.price_tier.v == null && estimatePriceTier(s.stars) != null) t.price_tier = { v: estimatePriceTier(s.stars), lvl: 'E' };
  const levels = Object.fromEntries(TAG_KEYS.map((k) => [k, t[k].lvl]));
  const known = TAG_KEYS.filter((k) => t[k].lvl);
  const verified = known.filter((k) => ['A', 'B'].includes(t[k].lvl));
  return [{
    id: p.id,
    name: s.name,
    zone: s.zone,
    osm_ref: s.osm_ref,
    geo: { lat: s.center.lat, lng: s.center.lng },
    stars: s.stars,
    status: record?.status ?? 'operating',
    website: facts.website?.v ?? s.tags?.website ?? (matchReview[p.id]?.platforms?.includes('ta') ? null : stripTracking(fetched[p.id]?.ta?.profile?.urls?.official)) ?? null,
    distances: distancesFor(s.center),
    selection: {
      coast_distance_m: Math.round(s.coastDistanceM),
      footprint_ha: s.footprintHa == null ? null : Math.round(s.footprintHa * 10) / 10,
      zone_rank: s.zoneRank,
      zone_candidates: zoneCandidates[s.zone],
      overall_rank: s.overallRank,
      selected_by: s.selectedBy,
    },
    ...ratingsFor(p.id, s.osm_ref, record),
    price_tier: t.price_tier.v,
    food_concept: t.food_concept.v,
    decision_tags: { beach_type: t.beach_type.v, guest_profile: t.guest_profile.v },
    levels,
    tags_confidence: !known.length ? 'untagged' : verified.length === TAG_KEYS.length ? 'sourced' : verified.length ? 'partly_sourced' : 'estimated',
    sources: cur?.sources ?? [],
    research: record
      ? { checked_at: record.checked_at, done: isDone(record), facts, upsides: withShort(record.upsides), downsides: withShort(record.downsides), period: record.period ?? null }
      : null,
  }];
});

// ---- validation
const refsKnown = new Set(pinned.map((p) => p.osm_ref));
const warnings = [];
for (const [ref, record] of Object.entries(research)) {
  if (!refsKnown.has(ref)) { problems.push(`${ref}: research record for a resort that is not pinned`); continue; }
  const result = validateRecord(ref, record);
  problems.push(...result.errors);
  warnings.push(...result.warnings);
}
problems.push(...resorts.flatMap((r) => validate(r, schema).map((e) => `${r.id} ${e}`)));
if (new Set(resorts.map((r) => r.osm_ref)).size !== resorts.length) problems.push('duplicate osm_ref');
if (problems.length) {
  console.error(`✗ ${problems.length} problem(s) (showing 15):\n  ${problems.slice(0, 15).join('\n  ')}`);
  process.exit(1);
}

// ---- coverage
const AB = ['A', 'B'];
const FIELDS = [
  ['P1', 'Google rating', (r) => r.google_rating != null, null],
  ['P1', 'Tripadvisor rating', (r) => r.ta_rating != null, null],
  ['P1', 'HolidayCheck rating', (r) => r.hc_rating != null, null],
  ['P1', 'Board', (r) => r.levels.food_concept, (r) => AB.includes(r.levels.food_concept)],
  ['P1', 'Price tier', (r) => r.levels.price_tier, (r) => AB.includes(r.levels.price_tier)],
  ['P1', 'Beach type', (r) => r.levels.beach_type, (r) => AB.includes(r.levels.beach_type)],
  ['P1', 'Sea entry', (r) => r.research?.facts.sea_entry, (r) => AB.includes(r.research?.facts.sea_entry?.lvl)],
  ['P1', 'Guest type', (r) => r.levels.guest_profile, (r) => AB.includes(r.levels.guest_profile)],
  ['P1', 'Dining counts + all-inclusive', (r) => r.research?.facts.dining, (r) => AB.includes(r.research?.facts.dining?.lvl)],
  ['P1', 'Upsides ≥ 3', (r) => (r.research?.upsides.length ?? 0) >= 3, null],
  ['P1', 'Downsides ≥ 3', (r) => (r.research?.downsides.length ?? 0) >= 3, null],
  ['P1', 'Year built', (r) => r.research?.facts.year_built, (r) => AB.includes(r.research?.facts.year_built?.lvl)],
  ['P1', 'Last renovation', (r) => r.research?.facts.renovation, (r) => AB.includes(r.research?.facts.renovation?.lvl)],
  ['P1', 'Website', (r) => r.website, null],
  ['P2', 'Stars', (r) => r.stars, null],
  ['P2', 'Rooms', (r) => r.research?.facts.rooms, null],
  ['P2', 'Aqua park', (r) => r.research?.facts.aqua_park, null],
  ['P2', "Kids' club", (r) => r.research?.facts.kids_club, null],
  ['P2', 'Dive centre', (r) => r.research?.facts.dive_centre, null],
  ['P2', 'Kite centre', (r) => r.research?.facts.kite_centre, null],
  ['P2', 'Distances', (r) => r.distances, null],
  ['P3', 'Spa', (r) => r.research?.facts.spa, null],
  ['P3', 'Gym', (r) => r.research?.facts.gym, null],
  ['P3', 'Accessibility', (r) => r.research?.facts.accessible, null],
];
const n = resorts.length;
const pct = (c) => Math.round((c / n) * 100);
const coverageRows = FIELDS.map(([prio, label, has, ok]) => ({
  prio, label, filled: resorts.filter((r) => has(r)).length, verified: ok ? resorts.filter((r) => ok(r)).length : null,
}));
const filledOf = (label) => coverageRows.find((c) => c.label === label).filled;
const researched = resorts.filter((r) => r.research);
const done = researched.filter((r) => r.research.done);

// deterministic data version: date of the newest input + short content hash
const newest = [snapshot.meta.fetched_at, ...researched.map((r) => r.research.checked_at), ...resorts.map((r) => r.ratings_updated)].filter(Boolean).sort().at(-1);
const hash = crypto.createHash('sha1').update(JSON.stringify(resorts)).digest('hex').slice(0, 6);
const meta = {
  data_version: `${newest}.${hash}`,
  total: n,
  researched: researched.length,
  done: done.length,
  coverage: {
    dining: filledOf('Dining counts + all-inclusive'),
    sea_entry: filledOf('Sea entry'),
    renovation: filledOf('Last renovation'),
    aqua_park: filledOf('Aqua park'),
    kids_club: filledOf("Kids' club"),
    dive_centre: filledOf('Dive centre'),
    kite_centre: filledOf('Kite centre'),
    ratings: resorts.filter((r) => r.composite_score != null).length,
  },
};

fs.mkdirSync(path.dirname(rel('src/data/resorts_master.json')), { recursive: true });
fs.writeFileSync(rel('src/data/resorts_master.json'), `${JSON.stringify(resorts, null, 2)}\n`);
fs.writeFileSync(rel('src/data/meta.json'), `${JSON.stringify(meta, null, 2)}\n`);

// ---- reports
const byZone = Object.groupBy(resorts, (r) => r.zone);
const unusedCurated = curated.filter((c) => !used.has(c)).map((c) => c.name);
fs.writeFileSync(rel('docs/generated/SELECTION.md'), `# Resort selection

_Generated by \`npm run data\` from the OpenStreetMap snapshot of ${snapshot.meta.fetched_at} (${snapshot.meta.source}). Do not edit by hand._

Every resort passes the same rules (\`workflows/select_resorts.mjs\`). The list is **frozen** in \`workflows/pinned.json\`
so ids and research stay stable; removing a resort needs an explicit edit.

| Step | Rule | Remaining | Removed |
|---|---|---:|---:|
${steps.map((s, i) => `| ${i} | ${s.rule} | ${s.remaining} | ${s.removed.length} |`).join('\n')}

R7 keeps each zone's ${RULES.minPerZone} largest resorts (all, if fewer qualify), then fills up to ${RULES.total} with the largest sites overall.
Site size (OSM outline) stands in for resort size until review counts exist.

## Selected resorts (${n})

${Object.entries(byZone).map(([zone, list]) => `### ${zone} — ${list.length} of ${zoneCandidates[zone]} candidates

| # in zone | # overall | Resort | Site | To coast | Stars | Selected by |
|---:|---:|---|---:|---:|---:|---|
${[...list].sort((a, b) => (a.selection.zone_rank ?? 999) - (b.selection.zone_rank ?? 999)).map((r) => `| ${r.selection.zone_rank ?? '–'} | ${r.selection.overall_rank ?? '–'} | [${r.name}](https://www.openstreetmap.org/${r.osm_ref}) | ${r.selection.footprint_ha ?? '–'} ha | ${r.selection.coast_distance_m} m | ${r.stars ?? '–'} | ${{ area_minimum: 'area minimum', overall_size: 'size overall', pinned: 'pinned (review)' }[r.selection.selected_by]} |`).join('\n')}`).join('\n\n')}

## Pinned but no longer matching the rules — ${keptPinned.length}

Kept because the list is frozen; review whether they should stay.

${keptPinned.length ? keptPinned.map((k) => `- ${k}`).join('\n') : 'None.'}

## Re-mapped in OpenStreetMap — ${remapped.length}

The resort's OSM element was replaced (same name, within 300 m); the pinned id and research follow it.

${remapped.length ? remapped.map((r) => `- ${r}`).join('\n') : 'None.'}

## New candidates (qualify by the rules, not pinned) — ${newCandidates.length}

${newCandidates.length ? newCandidates.map((c) => `- ${c.name} (${c.osm_ref}, ${c.zone})`).join('\n') : 'None.'}

## Curated tags not used (${unusedCurated.length})

${unusedCurated.map((c) => `- ${c}`).join('\n')}

Data © OpenStreetMap contributors, ODbL.
`);

fs.writeFileSync(rel('docs/generated/COVERAGE.md'), `# Research coverage

_Generated by \`npm run data\`. Data version \`${meta.data_version}\`. Do not edit by hand._

**${researched.length} of ${n} resorts researched · ${done.length} complete (R4).** "Verified" = evidence level A or B.

| Prio | Field | Filled | Verified (A/B) |
|---|---|---:|---:|
${coverageRows.map((c) => `| ${c.prio} | ${c.label} | ${c.filled}/${n} (${pct(c.filled)} %) | ${c.verified == null ? '–' : `${c.verified}/${n}`} |`).join('\n')}

## Researched resorts

| Resort | Checked | Complete | Upsides | Downsides | Facts |
|---|---|:-:|---:|---:|---:|
${researched.map((r) => `| ${r.name} | ${r.research.checked_at} | ${r.research.done ? '✓' : '–'} | ${r.research.upsides.length} | ${r.research.downsides.length} | ${Object.keys(r.research.facts).length} |`).join('\n') || '| – | | | | | |'}

## Validator warnings (${warnings.length})

${warnings.map((w) => `- ${w}`).join('\n') || 'None.'}
`);

console.log(`✓ ${n} resorts · v${meta.data_version} · researched ${researched.length} (complete ${done.length}) · warnings ${warnings.length}`);

// ---- data-quality gate (hard rules fail the build; writes docs/generated/DATA_QUALITY.md + DATA_DICTIONARY.md)
await import('./dq_check.mjs');
if (remapped.length) console.log(`  ↻ ${remapped.length} resort(s) re-mapped in OSM and followed: ${remapped.join('; ')}`);
if (keptPinned.length) console.log(`  ⚠ ${keptPinned.length} pinned resort(s) no longer match the rules and were kept: ${keptPinned.join('; ')}`);
if (newCandidates.length) console.log(`  ${newCandidates.length} new candidate(s) qualify but are not pinned (see docs/generated/SELECTION.md)`);
