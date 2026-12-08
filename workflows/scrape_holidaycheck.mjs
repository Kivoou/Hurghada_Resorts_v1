#!/usr/bin/env node
/**
 * HolidayCheck scraper: finds each resort's hotel page, reads the rating from it and saves everything.
 *
 *   node workflows/scrape_holidaycheck.mjs [--only=hrg-001,hrg-002] [--limit=N] [--recheck] [--gap=1500]
 *
 * Per resort (all requests sequential, one every --gap ms, no parallelism):
 *   1. search:  GET /svc/search-mixer/search?query=<name>      → candidate hotels in Egypt (JSON)
 *   2. page:    GET /hi/x/<hotel-id>                           → rating, review count, recommendation, coordinates
 * A hotel is accepted only if its name (or a former/alternative name) matches ours AND the coordinates on
 * its own page are close enough: same name ≤ 3000 m, shared distinctive word ≤ 300 m (same rule as Tripadvisor).
 * Queries tried in order: the OSM name, researched aliases (workflows/ta_aliases.json), a shortened name.
 *
 * Output: workflows/holidaycheck_scraped.json, saved after EVERY resort (an interrupted run loses nothing;
 * a re-run skips resorts already done). Nothing else is changed: see apply_holidaycheck.mjs / compare_holidaycheck.mjs.
 * A 429/403 stops the run immediately (no retries, no waiting around).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { namesEquivalent, sharesDistinctiveWord } from './lib/names.mjs';
import { haversineMetres } from './fetch_ratings.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'workflows/holidaycheck_scraped.json');
const BASE = 'https://www.holidaycheck.de';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
export const HC_MATCH_METRES = 3000;
export const HC_WEAK_MATCH_METRES = 300;
export const WEAK_NAME_MIN_REVIEWS = 30;

/** Latin look-alikes for Cyrillic letters (one OSM name contains a Cyrillic "а" that breaks every search). */
const HOMOGLYPHS = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', А: 'A', Е: 'E', О: 'O', Р: 'P', С: 'C', Х: 'X' };
const asText = (x) => (typeof x === 'string' ? x : x?.name ?? x?.value ?? '');
export const cleanName = (s) => asText(s).replace(/[а-яА-Я]/g, (c) => HOMOGLYPHS[c] ?? c).replace(/\s*\(ex\.?[^)]*\)/i, '').replace(/\s+/g, ' ').trim();
export const shortName = (s) => cleanName(s).replace(/\b(resort|hotel|beach|spa|aqua|park|aquapark|club|the|and|&|by)\b/gi, ' ').replace(/\s+/g, ' ').trim();

/** Reads the JSON value that follows `"key":` in the page's embedded state (bracket-matched; `undefined` → null). */
export function extractJson(html, key, from = 0) {
  const at = html.indexOf(`"${key}":`, from);
  if (at < 0) return null;
  let i = at + key.length + 3;
  const open = html[i];
  if (open !== '{' && open !== '[') return null;
  const close = open === '{' ? '}' : ']';
  let depth = 0; let inStr = false;
  for (let j = i; j < html.length; j += 1) {
    const c = html[j];
    if (inStr) { if (c === '\\') j += 1; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth += 1;
    else if (c === close) { depth -= 1; if (depth === 0) { try { return JSON.parse(html.slice(i, j + 1).replace(/:undefined/g, ':null')); } catch { return null; } } }
  }
  return null;
}

const r4 = (x) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : null);

/** Everything beyond the rating core that the hotel page offers (aspects, travel types, tags, audiences, ...). */
export function parseHotelDetail(html, hotelId) {
  const at = Math.max(0, html.indexOf(`"hotelId":"${hotelId}"`));
  const aspects = extractJson(html, 'ratingPerAspectGroup', at) ?? [];
  const travel = extractJson(html, 'perTraveledWith', at) ?? {};
  const usp = extractJson(html, 'reviewCalculations', at)?.uniqueSellingPoints ?? [];
  let ld = null;
  for (const m of html.matchAll(/<script type=application\/ld\+json>(.*?)<\/script>/gs)) {
    try { const d = JSON.parse(m[1]); if (d['@type'] === 'Hotel') { ld = d; break; } } catch { /* not this block */ }
  }
  const name = (x) => (typeof x === 'string' ? x : x?.name ?? null);
  const tail = html.slice(at, at + 3000);
  const award = tail.match(/"latestAward":\{"id":"[^"]*","category":"([A-Z_]+)","year":(\d+)\}/);
  return {
    aspects: Object.fromEntries(aspects.filter((a) => a?.aspectGroup).map((a) => [a.aspectGroup.toLowerCase(), r4(a.rating)])),
    by_traveler: Object.fromEntries(Object.entries(travel).map(([k, v]) => [k.toLowerCase(), {
      count: (v.countUnarchived ?? 0) + (v.countArchived ?? 0), rating: r4(v.rating), recommend_pct: v.recommendation == null ? null : Math.round(v.recommendation * 100),
    }])),
    tags: (ld?.amenityFeature ?? []).map(name).filter(Boolean),
    tag_codes: usp,
    audiences: (ld?.audience ?? []).map(name).filter(Boolean),
    languages: (ld?.availableLanguage ?? []).map(name).filter(Boolean),
    award: award ? { category: award[1], year: Number(award[2]) } : null,
    photos: Number(tail.match(/"pictureCount":(\d+)/)?.[1]) || null,
    address: ld?.address?.streetAddress?.replace(/\s*[\r\n]+\s*/g, ', ') ?? null,
  };
}

/** Pulls the hotel's own figures out of a hotel page (embedded state: native 1–6 rating, not the rounded /10 one). */
export function parseHotelPage(html, hotelId) {
  const at = html.indexOf(`"hotelId":"${hotelId}"`);
  if (at < 0) return null;
  const head = html.slice(Math.max(0, at - 400), at);
  const tail = html.slice(at, at + 1500);
  const num = (re, s = tail) => { const m = s.match(re); return m ? Number(m[1]) : null; };
  const geo = [...head.matchAll(/"geo":\{"type":"Point","coordinates":\[(-?[\d.]+),(-?[\d.]+)\]\}/g)].at(-1);
  const former = tail.match(/"formerNames":(\[[^\]]*\]|undefined|null)/)?.[1];
  return {
    id: hotelId,
    name: tail.match(/"name":"((?:[^"\\]|\\.)*)"/)?.[1] ?? null,
    former_names: former && former.startsWith('[') ? JSON.parse(former) : [],
    stars: num(/"stars":(\d+(?:\.\d+)?)/),
    rating: num(/"rating":(\d+(?:\.\d+)?)/),
    count: num(/"reviewCount":(\d+)/),
    recommend: num(/"recommendation":(\d+(?:\.\d+)?)/),
    geo: geo ? { lat: Number(geo[2]), lng: Number(geo[1]) } : null,
    jsonld_rating_10: Number(html.match(/"aggregateRating":\{[^}]*"ratingValue":"([\d.]+)"/)?.[1]) || null,
  };
}

const UNIT_WORDS = /apartments?|studios?|chalets?|bedroom|\bunit\b|\bBR\b|شاليه/i; // not "villas": "Resort, Spa & Villas" is a resort

export function acceptHolidayCheck(resort, names, hotelNames, distanceM) {
  if (!Number.isFinite(distanceM)) return false;
  const mine = [resort.name, ...names].map(cleanName);
  // HolidayCheck lists thousands of single apartments/chalets named after resorts: never a resort unless we are one too
  if (!mine.some((n) => UNIT_WORDS.test(n)) && hotelNames.length && hotelNames.every((n) => UNIT_WORDS.test(n))) return false;
  if (mine.some((a) => hotelNames.some((b) => namesEquivalent(a, b)))) return distanceM <= HC_MATCH_METRES;
  return distanceM <= HC_WEAK_MATCH_METRES && mine.some((a) => hotelNames.some((b) => sharesDistinctiveWord(a, b)));
}

export function explainHcMiss(reason) {
  const r = String(reason ?? '');
  if (r === 'no hotel found') return 'HolidayCheck search returned no hotel in Egypt with a similar name.';
  let m;
  if ((m = r.match(/^no reviews: "(.+)"$/))) return `HolidayCheck has "${m[1]}" but no reviews or rating yet.`;
  if ((m = r.match(/^rejected "(.+)": partial name, only (\d+) review/))) return `HolidayCheck's closest match "${m[1]}" only partly matches our name and has just ${m[2]} review(s), so it is probably a different hotel and is not used.`;
  if ((m = r.match(/^rejected "(.+)" at (\d+) m$/))) return `HolidayCheck's closest match "${m[1]}" is ${m[2]} m from our map point and the name does not match closely enough, so it is not used.`;
  return `Not used: ${r}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function scrapeResort(resort, { names = [], fetchImpl = fetch, gapMs = 0, log = () => {} } = {}) {
  const get = async (url, json) => {
    const res = await fetchImpl(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html', 'accept-language': 'de,en;q=0.8' } });
    if (res.status === 429 || res.status === 403) { const e = new Error(`HTTP ${res.status} from holidaycheck.de: stopping`); e.code = 'BLOCKED'; throw e; }
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).pathname}`);
    return json ? res.json() : res.text();
  };
  const queries = [...new Set([cleanName(resort.name), ...names.map(cleanName), shortName(resort.name)].filter((q) => q.length >= 3))].slice(0, 4);
  const tried = new Set();
  let nearest = null; // best rejected/no-review candidate, for the comment
  for (const query of queries) {
    const search = await get(`${BASE}/svc/search-mixer/search?query=${encodeURIComponent(query)}`, true);
    if (gapMs) await sleep(gapMs);
    const hits = (search.hotels?.entities ?? []).filter((h) => h.classifier === 'HOTEL' && (h.parents ?? []).includes('Ägypten'));
    const named = hits
      .map((h) => ({ h, hn: [h.name, ...(h.alternativeNames ?? [])].map(cleanName).filter(Boolean) }))
      .filter(({ hn }) => [resort.name, ...names].map(cleanName).some((a) => hn.some((b) => namesEquivalent(a, b) || sharesDistinctiveWord(a, b))))
      .filter(({ h }) => !tried.has(h.id))
      .slice(0, 3);
    // Evaluate every candidate, then prefer: same name over partial name, then the most reviews
    // (a resort's main page has far more reviews than a sub-listing such as "Fort Arabesque - The West Bay").
    const accepted = [];
    for (const { h, hn } of named) {
      tried.add(h.id);
      const html = await get(`${BASE}/hi/x/${h.id}`, false);
      if (gapMs) await sleep(gapMs);
      const page = parseHotelPage(html, h.id);
      if (!page?.geo) continue;
      page.detail = parseHotelDetail(html, h.id);
      const distanceM = haversineMetres(resort.geo, page.geo);
      const allNames = [...hn, ...(page.name ? [cleanName(page.name)] : []), ...page.former_names.map(cleanName).filter(Boolean)];
      if (!acceptHolidayCheck(resort, names, allNames, distanceM)) { nearest ??= `rejected "${page.name}" at ${Math.round(distanceM)} m`; continue; }
      if (page.rating == null || !page.count) { nearest = `no reviews: "${page.name}"`; continue; }
      const mine = [resort.name, ...names].map(cleanName);
      const sameName = mine.some((a) => allNames.some((b) => namesEquivalent(a, b)));
      // a partly matching name needs real evidence: a hotel with a handful of reviews is more likely a namesake
      if (!sameName && page.count < WEAK_NAME_MIN_REVIEWS) { nearest = `rejected "${page.name}": partial name, only ${page.count} review(s)`; continue; }
      accepted.push({ h, page, distanceM, sameName });
    }
    if (accepted.length) {
      const { h, page, distanceM } = accepted.sort((a, b) => b.sameName - a.sameName || b.page.count - a.page.count)[0];
      return {
        hc_id: h.id,
        url: `${BASE}/hi/${h.landingLink?.split('/')[0] ?? 'x'}/${h.id}`,
        matched_name: page.name,
        former_names: page.former_names,
        stars: page.stars,
        rating: Math.round(page.rating * 10000) / 10000, // native 1–6 scale, 4 decimals (rounded once, to 1 decimal, only when applied)
        count: page.count,
        recommend_pct: page.recommend == null ? null : Math.round(page.recommend * 100),
        distance_m: Math.round(distanceM),
        query,
        detail: page.detail,
        scraped_at: new Date().toISOString(),
      };
    }
  }
  const reason = nearest ?? 'no hotel found';
  return { miss: { reason, comment: explainHcMiss(reason), at: new Date().toISOString() } };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
  const only = arg('only')?.split(',').filter(Boolean);
  const limit = arg('limit') ? Number(arg('limit')) : undefined;
  const gapMs = Number(arg('gap') ?? 1500);
  const recheck = process.argv.includes('--recheck');
  const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/resorts_master.json'), 'utf8'));
  const aliases = fs.existsSync(path.join(ROOT, 'workflows/ta_aliases.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/ta_aliases.json'), 'utf8')) : {};
  const ratings = fs.existsSync(path.join(ROOT, 'workflows/ratings.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/ratings.json'), 'utf8')) : {};
  // Extra names to search by and to accept: researched aliases plus the name Tripadvisor uses for the same hotel
  const hcAliases = fs.existsSync(path.join(ROOT, 'workflows/hc_aliases.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/hc_aliases.json'), 'utf8')) : {};
  const namesFor = (id) => [...new Set([...(hcAliases[id]?.names ?? []), ...(aliases[id]?.names ?? []), ratings[id]?.ta?.matched_name].filter(Boolean))];
  const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  if (process.argv.includes('--refresh')) { // re-read the already matched hotel pages (no search): adds/updates the detail block
    const ids = Object.entries(done).filter(([id, v]) => v.hc_id && (!only || only.includes(id))).map(([id]) => id).slice(0, limit ?? Infinity);
    console.log(`Refreshing ${ids.length} matched hotel page(s), one request every ${gapMs} ms`);
    let n = 0; let bad = 0;
    for (const id of ids) {
      const v = done[id];
      try {
        const res = await fetch(`${BASE}/hi/x/${v.hc_id}`, { headers: { 'user-agent': UA, accept: 'text/html', 'accept-language': 'de,en;q=0.8' } });
        if (res.status === 429 || res.status === 403) { console.log(`  ✗ HTTP ${res.status}: stopping`); break; }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const page = parseHotelPage(html, v.hc_id);
        if (!page || page.rating == null) throw new Error('hotel data not found on the page');
        done[id] = { ...v, rating: r4(page.rating), count: page.count, recommend_pct: page.recommend == null ? null : Math.round(page.recommend * 100), stars: page.stars, detail: parseHotelDetail(html, v.hc_id), scraped_at: new Date().toISOString() };
        fs.writeFileSync(OUT, `${JSON.stringify(done, null, 2)}\n`);
        n += 1; console.log(`  ✓ ${id} ${v.name}: ${Object.keys(done[id].detail.aspects).length} aspects, ${Object.keys(done[id].detail.by_traveler).length} traveller groups, ${done[id].detail.tags.length} tags`);
      } catch (e) { bad += 1; console.log(`  ✗ ${id} ${v.name}: ${e.message}`); }
      await sleep(gapMs);
    }
    console.log(`Summary: ${JSON.stringify({ refreshed: n, failed: bad })}`);
    process.exit(0);
  }
  const todo = seed.filter((r) => (!only || only.includes(r.id)) && (recheck || !done[r.id])).slice(0, limit ?? seed.length);
  console.log(`HolidayCheck: ${todo.length} resort(s) to scrape (${seed.length - todo.length} skipped), one request every ${gapMs} ms`);
  let ok = 0; let miss = 0; let failed = 0;
  for (const r of todo) {
    try {
      const res = await scrapeResort({ id: r.id, name: r.name, geo: r.geo }, { names: namesFor(r.id), gapMs });
      done[r.id] = { osm_ref: r.osm_ref, name: r.name, ...res };
      if (res.miss) { miss += 1; console.log(`  · ${r.id} ${r.name}: ${res.miss.reason}`); } else { ok += 1; console.log(`  ✓ ${r.id} ${r.name} → ${res.rating} (${res.count}, ${res.recommend_pct ?? '–'} %) "${res.matched_name}" ${res.distance_m} m`); }
      fs.writeFileSync(OUT, `${JSON.stringify(done, null, 2)}\n`);
    } catch (e) {
      failed += 1;
      console.log(`  ✗ ${r.id} ${r.name}: ${e.message}`);
      if (e.code === 'BLOCKED') break;
    }
  }
  console.log(`Summary: ${JSON.stringify({ scraped: ok, no_match: miss, failed })} → ${path.relative(ROOT, OUT)}`);
}
