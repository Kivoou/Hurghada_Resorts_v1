/**
 * Research records: format, validation, and flattening for the app.
 *
 * A research file (workflows/research/*.json) maps an OSM element to one record:
 *   { checked_at, status?, facts:{ key:{ v, lvl, src:[urls], alt?, note? } },
 *     upsides:[{t,n,src}], downsides:[{t,n,src}], period }
 * Evidence levels: A verified · B sourced · C estimate (search summary only) · X conflict.
 * Level C and X facts are shown as "est."/"⚠" and never enter the score.
 */
import { isOfficialCandidate } from './official.mjs';

export const LEVELS = ['A', 'B', 'C', 'X'];
export const BOARDS = ['All Inclusive', 'Ultra All Inclusive', 'Half Board', 'Full Board', 'Bed & Breakfast'];
export const BEACHES = ['sandy', 'house_reef', 'lagoon', 'pontoon', 'mixed'];
export const PROFILES = ['family', 'couples', 'adults_only', 'divers', 'kitesurfers', 'budget'];
export const SEA_ENTRY = ['sand', 'partly_coral', 'reef_plateau'];
export const AI_STATUS = ['included', 'limited', 'extra', 'n/a'];
export const DINING_TYPES = ['restaurants', 'buffet', 'a_la_carte', 'bars', 'cafes']; // 'restaurants' = total, type not stated
export const FACILITIES = ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre', 'spa', 'gym', 'accessible'];

const RULES = {
  year_built: { kind: 'int', min: 1980, max: 2026 },
  renovation: { kind: 'int', min: 1980, max: 2026 },
  rooms: { kind: 'int', min: 10, max: 3000 },
  min_age: { kind: 'enum', values: [12, 16, 18] },
  website: { kind: 'url' },
  board: { kind: 'enum', values: BOARDS },
  price_tier: { kind: 'int', min: 1, max: 4 },
  beach_type: { kind: 'enum', values: BEACHES },
  sea_entry: { kind: 'enum', values: SEA_ENTRY },
  guest_profile: { kind: 'enumArray', values: PROFILES },
  dining: { kind: 'dining' },
  ta: { kind: 'rating', max: 5 },
  hc: { kind: 'rating', max: 6 },
  ...Object.fromEntries(FACILITIES.map((f) => [f, { kind: 'bool' }])),
};

/** Fields that must be present for a resort to count as "done" (R4). */
export const DONE_FIELDS = ['website', 'year_built', 'board', 'price_tier', 'beach_type', 'guest_profile', 'dining'];
const MAX_AGE_MONTHS = 24;
const RATING_MAX_AGE_MONTHS = 12;
const NO_AGE_LIMIT = new Set(['year_built', 'renovation']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const monthsBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / (30.44 * 864e5);
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const isUrl = (s) => typeof s === 'string' && /^https:\/\/\S+$/.test(s);
/** Sites that share one data feed count as one source (RUBRICS.md "Independence"). */
const SHARED_FEED = /(^|\.)(expedia|hotels|travelocity|orbitz|wotif|ebookers)\./i;
const sourceFamily = (u) => { const h = new URL(u).host.replace(/^www\./, ''); return SHARED_FEED.test(`.${h}`) ? 'expedia-group' : h.split('.').slice(-2).join('.'); };
const independentSources = (sources) => new Set(sources.map(sourceFamily)).size;
const isBareHomepage = (s) => { try { const u = new URL(s); return (u.pathname === '/' || u.pathname === '') && !u.search; } catch { return false; } };

function checkValue(rule, v) {
  switch (rule.kind) {
    case 'int': return Number.isInteger(v) && v >= rule.min && v <= rule.max ? null : `expected integer ${rule.min}–${rule.max}`;
    case 'enum': return rule.values.includes(v) ? null : `expected one of ${rule.values.join(', ')}`;
    case 'enumArray': return Array.isArray(v) && v.length && new Set(v).size === v.length && v.every((x) => rule.values.includes(x)) ? null : `expected unique values of ${rule.values.join(', ')}`;
    case 'bool': return typeof v === 'boolean' ? null : 'expected true/false';
    case 'url': return isUrl(v) ? null : 'expected https URL';
    case 'rating':
      return v && typeof v.rating === 'number' && v.rating >= 1 && v.rating <= rule.max && Number.isInteger(v.count) && v.count >= 0
        ? null : `expected {rating 1–${rule.max}, count ≥ 0}`;
    case 'dining': {
      if (!v || typeof v !== 'object') return 'expected object';
      let total = 0;
      for (const [type, d] of Object.entries(v)) {
        if (!DINING_TYPES.includes(type)) return `unknown dining type "${type}"`;
        if (!Number.isInteger(d?.n) || d.n < 0 || d.n > 30) return `${type}.n expected integer 0–30`;
        if (!AI_STATUS.includes(d.ai)) return `${type}.ai expected one of ${AI_STATUS.join(', ')}`;
        total += d.n;
      }
      return total > 40 ? 'implausible total of venues (> 40)' : null;
    }
    default: return 'unknown rule';
  }
}

/**
 * @returns {{errors:string[], warnings:string[]}}
 */
export function validateRecord(ref, record, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(`${ref}: ${m}`);
  const warn = (m) => warnings.push(`${ref}: ${m}`);

  if (!ISO_DATE.test(record.checked_at ?? '')) err('checked_at must be YYYY-MM-DD');
  else if (record.checked_at > today) err('checked_at is in the future');
  if (record.status && !['operating', 'renamed', 'closed'].includes(record.status)) err(`status "${record.status}" invalid`);

  const facts = record.facts ?? {};
  for (const [key, fact] of Object.entries(facts)) {
    const rule = RULES[key];
    if (!rule) { err(`facts.${key}: unknown field`); continue; }
    if (!LEVELS.includes(fact.lvl)) err(`facts.${key}: lvl must be one of ${LEVELS.join('/')}`);
    if (fact.v === undefined || fact.v === null) { err(`facts.${key}: missing value (omit the fact if unknown)`); continue; }
    const problem = checkValue(rule, fact.v);
    if (problem) err(`facts.${key}: ${problem}`);
    const sources = fact.src ?? [];
    if (!Array.isArray(sources) || !sources.every(isUrl)) err(`facts.${key}: src must be https URLs`);
    if (['A', 'B'].includes(fact.lvl) && !sources.length) err(`facts.${key}: level ${fact.lvl} requires a source`);
    // Level A means "read on the hotel's own page" (RUBRICS.md). Chain homepages and aggregators do not qualify.
    if (fact.lvl === 'A' && Array.isArray(sources) && sources.length && sources.every(isUrl)) {
      const official = sources.filter((u) => isOfficialCandidate(u));
      if (!official.length && independentSources(sources) < 2) warn(`facts.${key}: level A needs the hotel's own page or ≥ 2 independent sources (has ${[...new Set(sources.map((u) => new URL(u).host))].join(', ')}); grade B/C instead`);
      else if (official.length && official.every(isBareHomepage)) warn(`facts.${key}: level A rests on a bare homepage (${new URL(official[0]).host}); confirm it is this hotel's own site, not a chain page`);
    }
    if (Array.isArray(sources) && new Set(sources).size !== sources.length) warn(`facts.${key}: duplicate source URL`);
    if (fact.lvl === 'X' && !(Array.isArray(fact.alt) && fact.alt.length)) err(`facts.${key}: conflict needs alt values`);
    const at = fact.at ?? record.checked_at;
    if (ISO_DATE.test(at ?? '') && !NO_AGE_LIMIT.has(key)) {
      const limit = rule.kind === 'rating' ? RATING_MAX_AGE_MONTHS : MAX_AGE_MONTHS;
      if (monthsBetween(at, today) > limit) warn(`facts.${key}: older than ${limit} months`);
    }
  }

  const { year_built: built, renovation: reno } = facts;
  if (built && reno && reno.v < built.v) err('renovation is before year_built');
  if (facts.min_age?.v >= 16 && facts.kids_club?.v === true) warn('adults-only age limit but kids_club = true');
  if (facts.board?.v === 'Bed & Breakfast' && Object.values(facts.dining?.v ?? {}).some((d) => d.ai === 'included')) warn('B&B board but dining marked included');
  if (facts.guest_profile?.v?.includes('adults_only') && !facts.min_age) warn('adults_only without min_age');

  for (const side of ['upsides', 'downsides']) {
    const list = record[side] ?? [];
    const seen = new Set();
    list.forEach((p, i) => {
      if (!p.t || words(p.t) > 12) err(`${side}[${i}]: text required, ≤ 12 words`);
      if (!Number.isInteger(p.n) || p.n < 1) err(`${side}[${i}]: n (number of sources) ≥ 1`);
      else if (p.n < 2) warn(`${side}[${i}]: single source`);
      if (!Array.isArray(p.src) || !p.src.length || !p.src.every(isUrl)) err(`${side}[${i}]: src must list https URLs`);
      const key = p.t?.toLowerCase();
      if (seen.has(key)) err(`${side}[${i}]: duplicate`);
      seen.add(key);
    });
    if (list.length && list.length < 3) warn(`${side}: only ${list.length} (need ≥ 3)`);
  }
  if ((record.upsides?.length || record.downsides?.length) && !record.period) err('period (review window) required with upsides/downsides');
  return { errors, warnings };
}

/** R4: is the record complete? */
export function isDone(record) {
  const facts = record.facts ?? {};
  return DONE_FIELDS.every((k) => facts[k] && facts[k].lvl !== 'X')
    && (record.upsides?.length ?? 0) >= 3 && (record.downsides?.length ?? 0) >= 3
    && (record.status ?? 'operating') === 'operating';
}

/** Distances (straight line) to the airport and the nearest town centre. Anchors from OpenStreetMap. */
export const AIRPORT = { name: 'Hurghada Airport', lat: 27.18, lng: 33.7884 };
export const TOWNS = [
  { name: 'Hurghada Marina', lat: 27.2278, lng: 33.8418 },
  { name: 'El Gouna (Abu Tig Marina)', lat: 27.4079, lng: 33.676 },
  { name: 'Safaga', lat: 26.7633, lng: 33.9384 },
];
export function haversineKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
export function distancesFor(geo) {
  const nearest = TOWNS.map((t) => ({ t, d: haversineKm(geo, t) })).sort((x, y) => x.d - y.d)[0];
  return { airport_km: Math.round(haversineKm(geo, AIRPORT) * 10) / 10, town_km: Math.round(nearest.d * 10) / 10, town: nearest.t.name };
}

/**
 * Price tier ESTIMATE from OSM stars when nothing better is known: 3★ → 1, 4★ → 2, 5★ → 3.
 * Tier 4 (luxury) is never estimated; it needs a source. Always shown as level C ("est.").
 */
export const estimatePriceTier = (stars) => ({ 3: 1, 4: 2, 5: 3 })[stars] ?? null;

// ---- second-source audit: apply verdicts to research records
const EXPEDIA_GROUP = /(^|\.)(expedia|hotels|hoteles|travelocity|orbitz|wotif|ebookers|vrbo|lastminute)\./;
/** Providers that share one data feed count as one. */
export function providerOf(url) {
  const host = new URL(url).host.replace(/^www\./, '');
  return EXPEDIA_GROUP.test(`.${host}.`) ? 'expedia-group' : host.split('.').slice(-2).join('.');
}

/**
 * agree    → add the new sources; level C becomes B only if ≥ 2 independent providers now back it
 * disagree → level X, the other value kept in `alt`, new sources added
 * unclear  → unchanged
 * Every audited fact is stamped with `audit` and `audited_at`. Returns counts.
 */
export function applyAudit(records, audit, date = '2026-12-07') {
  const counts = { agree: 0, disagree: 0, unclear: 0, upgraded: 0, skipped: 0 };
  for (const [ref, facts] of Object.entries(audit)) {
    for (const [key, result] of Object.entries(facts)) {
      const fact = records[ref]?.facts?.[key];
      if (!fact || !['agree', 'disagree', 'unclear'].includes(result?.verdict)) { counts.skipped += 1; continue; }
      counts[result.verdict] += 1;
      fact.audit = result.verdict;
      fact.audited_at = date;
      if (result.verdict === 'unclear') continue;
      const urls = (result.src ?? []).filter((u) => /^https:\/\/\S+$/.test(u));
      fact.src = [...new Set([...(fact.src ?? []), ...urls])];
      if (result.verdict === 'agree') {
        const providers = new Set(fact.src.map(providerOf));
        if (fact.lvl === 'C' && providers.size >= 2) { fact.lvl = 'B'; counts.upgraded += 1; }
      } else if (result.other != null && urls.length) {
        fact.lvl = 'X';
        fact.alt = [...(fact.alt ?? []), result.other];
        fact.note = [fact.note, `audit: ${result.note ?? 'independent source disagrees'}`].filter(Boolean).join('; ');
      } else {
        counts.disagree -= 1; counts.skipped += 1; delete fact.audit; delete fact.audited_at; // a disagreement needs a value and a source
      }
    }
  }
  return counts;
}
