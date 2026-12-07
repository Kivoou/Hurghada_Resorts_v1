/**
 * Reading a hotel's OWN website: discovery, text extraction and high-precision fact patterns.
 * Everything here is pure except `bingUrls` / `fetchText` (network). Only short facts are kept
 * (numbers, yes/no, a URL), never page text.
 */
import { compactName } from './names.mjs';

// ---- which pages are NOT the hotel's own site
const NOT_OFFICIAL = /(^|\.)(booking|expedia|hotels|hoteles|travelocity|orbitz|wotif|ebookers|lastminute|tripadvisor|trip|agoda|kayak|momondo|hotelscombined|trivago|skyscanner|priceline|oyster|wanderlog|facebook|instagram|youtube|twitter|x|wikipedia|wikimedia|pinterest|tiktok|linkedin|google|bing|mapcarta|holidaycheck|tui|jet2holidays|easyjet|thomascook|dertour|onthebeach|loveholidays|opodo|kiwi|reviewcentre|yelp|foursquare|yahoo|msn|reddit|quora|medium|blogspot|wordpress|bookingcom|hrs|despegar|almosafer|rehlat|wego|hurghada-hotels|egypt-hotels)\./i;
const hostOf = (u) => new URL(u).host.replace(/^www\./, '').toLowerCase();
export const isOfficialCandidate = (url) => !NOT_OFFICIAL.test(`.${hostOf(url)}.`);

/** Words that identify one resort (not generic words, areas or chain names shared by neighbours). */
const GENERIC = new Set(('resort resorts hotel hotels beach club spa aqua park aquapark waterpark bay the and of el al hurghada makadi sahl hasheesh hashesh gouna soma safaga abu naga red sea family star suites villas palace royal grand golden azur pickalbatros albatros jaz steigenberger serenity siva tui blue iberotel sentido labranda three corners sunrise sunny days')
  .split(' '));
const tokens = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w));

/** Does this URL look like THE page of this resort? (distinct name word, or the whole compact name, in host+path) */
export function urlMatchesResort(url, name) {
  const flat = `${hostOf(url)}${new URL(url).pathname}`.toLowerCase().replace(/[^a-z0-9]/g, '');
  const distinct = tokens(name);
  // the LONGEST distinctive word must be present ("fort" alone would match fortnite.com)
  if (distinct.length) return flat.includes([...distinct].sort((a, b) => b.length - a.length)[0]);
  const compact = compactName(name);
  return compact.length >= 6 && flat.includes(compact);
}

// ---- Bing discovery
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
/** Bing wraps result links; the real URL is base64url in the `u` parameter, prefixed "a1". */
export function unwrapBing(href) {
  try {
    const u = new URL(href.replace(/&amp;/g, '&')).searchParams.get('u');
    if (u?.startsWith('a1')) return Buffer.from(u.slice(2).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch { /* not a wrapped link */ }
  return href.replace(/&amp;/g, '&');
}
export async function bingUrls(query, n = 8) {
  const res = await fetch(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en`, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(25000),
  });
  const html = await res.text();
  const out = [];
  for (const m of html.matchAll(/<li class="b_algo"[\s\S]*?<a[^>]+href="(https?:\/\/[^"]+)"/g)) {
    const u = unwrapBing(m[1]);
    if (/^https?:\/\//.test(u) && !out.includes(u)) out.push(u);
    if (out.length >= n) break;
  }
  return { status: res.status, urls: out };
}

// ---- page fetching and text extraction
export async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !/html/i.test(type)) return { status: res.status, html: '' };
  const html = (await res.text()).slice(0, 1_500_000);
  return { status: res.status, html, finalUrl: res.url };
}
export function htmlToText(html) {
  // menus, headers and footers repeat site-wide ("spa", "kids club" in a nav bar): not facts about this hotel
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<nav[\s\S]*?<\/nav>|<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>|<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;|&#39;|&apos;/g, "'").replace(/&eacute;/g, 'é').replace(/&agrave;/g, 'à')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}
const LINK_HINT = /(dining|restaurant|bars?|facilit|activit|kids|family|children|about|rooms?|accommodation|suites|spa|water|leisure|entertainment|beach|diving|sports)/i;
/** A page may only be used if its text is about a hotel/resort in this region and names the resort. */
export function looksLikeHotelPage(text, resortName) {
  const word = distinctiveWord(resortName);
  return text.length >= 600
    && /hurghada|egypt|red sea|makadi|soma bay|safaga|sahl hasheesh|hasheesh|gouna/.test(text)
    && /\bhotel\b|\bresort\b/.test(text)
    && (!word || text.includes(word));
}

/** The page names the resort: its first two name words (fillers removed) appear together. */
const FILLER = new Set(['resort', 'resorts', 'hotel', 'hotels', 'spa', 'the', 'and', 'by', 'hurghada', 'egypt']);
export function mentionsNamePhrase(text, name) {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w));
  if (!words.length) return false;
  if (words.length === 1) return words[0].length >= 6 && text.split(words[0]).length > 2; // single word: at least twice
  return text.includes(words.slice(0, 2).join(' '));
}

/** The longest distinctive word of a resort name (used to find its page on a chain's site). */
export const distinctiveWord = (name) => [...tokens(name)].sort((a, b) => b.length - a.length)[0] ?? null;

/** Same-site links worth reading next (max `n`). */
export function usefulLinks(html, baseUrl, n = 3) {
  const base = new URL(baseUrl);
  const out = [];
  for (const m of html.matchAll(/<a[^>]+href="([^"#]+)"/gi)) {
    let u;
    try { u = new URL(m[1].replace(/&amp;/g, '&'), base); } catch { continue; }
    if (u.host !== base.host || !/^https?:$/.test(u.protocol)) continue;
    if (/\.(jpg|jpeg|png|gif|pdf|svg|webp|css|js|zip)$/i.test(u.pathname)) continue;
    if (!LINK_HINT.test(u.pathname)) continue;
    const href = `${u.origin}${u.pathname}`;
    if (href !== `${base.origin}${base.pathname}` && !out.includes(href)) out.push(href);
    if (out.length >= n) break;
  }
  return out;
}

// ---- fact patterns (precision over recall; ambiguous → nothing)
const uniq = (arr) => [...new Set(arr)];
const nums = (text, re) => uniq([...text.matchAll(re)].map((m) => Number(m[1])));
const only = (values, ok) => { const v = values.filter(ok); return v.length === 1 ? v[0] : null; };

/** @returns {Record<string, any>} facts found in this text; each key only when unambiguous */
export function extractFacts(text) {
  if (text.length < 600) return {}; // an empty shell or a script-only page says nothing
  const f = {};

  const rooms = only(nums(text, /\b(\d{2,4})\s+(?:rooms?|suites?|guest\s*rooms?|villas?|accommodations?)\b/g), (v) => v >= 40 && v <= 2500);
  if (rooms) f.rooms = rooms;

  const dining = {};
  const alc = only(nums(text, /\b(\d{1,2})\s+(?:[a-z-]+\s+)?(?:à|a)\s*la\s*carte(?:\s+restaurants?)?/g), (v) => v >= 1 && v <= 15);
  const buf = only(nums(text, /\b(\d{1,2})\s+(?:[a-z-]+\s+)?buffet(?:\s+restaurants?)?/g), (v) => v >= 1 && v <= 6);
  const rest = only(nums(text, /\b(\d{1,2})\s+(?:[a-z-]+\s+){0,2}restaurants?\b/g), (v) => v >= 2 && v <= 15);
  const bars = only(nums(text, /\b(\d{1,2})\s+(?:[a-z-]+\s+){0,2}bars?\b/g), (v) => v >= 2 && v <= 20);
  const cafes = only(nums(text, /\b(\d{1,2})\s+(?:[a-z-]+\s+)?caf[eé]s?\b/g), (v) => v >= 1 && v <= 8);
  if (alc) dining.a_la_carte = { n: alc, ai: 'n/a' };
  if (buf) dining.buffet = { n: buf, ai: 'n/a' };
  if (rest && !alc && !buf) dining.restaurants = { n: rest, ai: 'n/a' };
  if (bars) dining.bars = { n: bars, ai: 'n/a' };
  if (cafes) dining.cafes = { n: cafes, ai: 'n/a' };
  if (Object.keys(dining).length) f.dining = dining;

  if (/(?:kids|children'?s?|mini)['’]?\s*club/.test(text)) f.kids_club = true;
  if (/aqua\s*park|water\s*park|waterpark|water\s*slides?/.test(text)) f.aqua_park = true;
  if (/dive\s*(?:centre|center)|diving\s*(?:centre|center|school)|\bpadi\b/.test(text)) f.dive_centre = true;
  if (/kite\s*(?:centre|center|school|surf)/.test(text)) f.kite_centre = true;
  if (/\bspa\b/.test(text)) f.spa = true;
  if (/\bgym\b|fitness\s*(?:centre|center|room)/.test(text)) f.gym = true;

  if (/ultra\s*all[\s-]*inclusive/.test(text)) f.board = 'Ultra All Inclusive';
  else if (/all[\s-]*inclusive/.test(text) && !/half\s*board/.test(text)) f.board = 'All Inclusive';

  const adults = text.match(/adults?[\s-]*only[\s\S]{0,80}?\b(16|18)\s*\+|\b(16|18)\s*\+[\s\S]{0,80}?adults?[\s-]*only/);
  if (adults) f.min_age = Number(adults[1] ?? adults[2]);

  const built = only(nums(text, /\b(?:opened|built|inaugurated|established|launched)\s+(?:its\s+doors\s+)?(?:in\s+)?(19[89]\d|20[0-2]\d)\b/g), () => true);
  if (built) f.year_built = built;
  const reno = only(uniq([...nums(text, /(?:renovat\w+|refurbish\w+|revamp\w*)\D{0,60}?\b(20[12]\d)\b/g), ...nums(text, /\b(20[12]\d)\b\D{0,40}?(?:renovat\w+|refurbish\w+)/g)]), () => true);
  if (reno) f.renovation = reno;
  return f;
}

// ---- merge official facts into research records
const FACT_SOURCE_NOTE = 'official hotel page';
/**
 * Official page text wins. Same value → level A. Different value → official value, note keeps the old one.
 * Dining: official types override those types; level A only if the official page covers every type we had.
 * @returns counts
 */
export function applyOfficial(records, report, date = '2026-12-07') {
  const counts = { confirmed: 0, added: 0, overridden: 0, resorts: 0 };
  for (const [ref, entry] of Object.entries(report)) {
    if (!entry?.page || !entry.facts || !Object.keys(entry.facts).length) continue;
    const rec = (records[ref] ??= { checked_at: date, facts: {}, upsides: [], downsides: [], period: null });
    const facts = rec.facts;
    counts.resorts += 1;
    for (const [key, value] of Object.entries(entry.facts)) {
      const old = facts[key];
      const stamp = { lvl: 'A', official: true, official_at: date };
      if (key === 'dining') {
        const merged = { ...(old?.v ?? {}) };
        for (const [type, d] of Object.entries(value)) merged[type] = { n: d.n, ai: merged[type]?.ai ?? d.ai };
        const coversAll = old ? Object.keys(old.v).every((t) => value[t]) : true;
        const sameCounts = old && Object.entries(value).every(([t, d]) => old.v[t]?.n === d.n);
        facts.dining = { ...old, v: merged, ...stamp, lvl: coversAll ? 'A' : 'B', src: [...new Set([...(old?.src ?? []), entry.page])] };
        if (old && !sameCounts) facts.dining.note = [old.note, `official page counts override earlier listings (${JSON.stringify(old.v)})`].filter(Boolean).join('; ');
        counts[old ? (sameCounts ? 'confirmed' : 'overridden') : 'added'] += 1;
        continue;
      }
      if (!old) { facts[key] = { v: value, ...stamp, src: [entry.page], note: FACT_SOURCE_NOTE }; counts.added += 1; continue; }
      const same = JSON.stringify(old.v) === JSON.stringify(value);
      if (value === true && old.v === false) {
        // a keyword on the page can describe a shared or nearby facility: flag, do not flip a recorded "no"
        facts[key] = { ...old, lvl: 'X', alt: [true], src: [...new Set([...(old.src ?? []), entry.page])], note: [old.note, 'official page mentions it (may be a shared or nearby facility)'].filter(Boolean).join('; ') };
        counts.overridden += 1;
        continue;
      }
      facts[key] = { ...old, v: value, ...stamp, src: [...new Set([...(old.src ?? []), entry.page])] };
      delete facts[key].alt;
      if (same) counts.confirmed += 1;
      else { facts[key].note = [old.note, `official page says ${JSON.stringify(value)}; earlier listing said ${JSON.stringify(old.v)}`].filter(Boolean).join('; '); counts.overridden += 1; }
    }
  }
  return counts;
}
