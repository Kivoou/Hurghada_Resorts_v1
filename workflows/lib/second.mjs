/**
 * Second-source check at scale: judge recorded facts against search-result text from
 * providers other than the ones already used. Conservative: anything not clearly
 * stated for THIS hotel is "unclear". Pure functions; the network part is in second_source.mjs.
 */
import { providerOf } from './research.mjs';
import { distinctiveWord } from './official.mjs';

const SKIP_HOST = /(^|\.)(facebook|instagram|youtube|twitter|x|pinterest|tiktok|wikipedia|wikimedia|reddit|quora|google|bing|mapcarta)\./i;
const uniq = (a) => [...new Set(a)];
const numsBefore = (text, re) => uniq([...text.matchAll(re)].map((m) => Number(m[1])));

/** Keep snippets that are independent of `existingSources` and clearly about this hotel. */
export function usableSnippets(snippets, existingSources, resortName) {
  const used = new Set(existingSources.map((u) => { try { return providerOf(u); } catch { return null; } }));
  const word = distinctiveWord(resortName);
  return snippets.filter((s) => {
    let host;
    try { host = new URL(s.url).host; } catch { return false; }
    if (SKIP_HOST.test(`.${host}.`) || used.has(providerOf(s.url))) return false;
    return !word || s.text.includes(word); // must name the hotel (its most distinctive word)
  });
}

function judgeNumber(snips, re, recorded) {
  const found = uniq(snips.flatMap((s) => numsBefore(s.text, re)));
  if (found.includes(recorded)) return { verdict: 'agree', src: snips.filter((s) => numsBefore(s.text, re).includes(recorded)).map((s) => s.url).slice(0, 2) };
  const other = found.filter((n) => n !== recorded);
  if (other.length === 1) return { verdict: 'disagree', other: other[0], src: snips.filter((s) => numsBefore(s.text, re).includes(other[0])).map((s) => s.url).slice(0, 2) };
  return { verdict: 'unclear' };
}
const mentions = (snips, re) => snips.filter((s) => re.test(s.text)).map((s) => s.url).slice(0, 2);

/**
 * @param facts   the recorded facts of one resort
 * @param snippets [{url, text}] (text lower-cased) from independent providers about this hotel
 * @returns audit entries in the format applyAudit expects ({fact: {verdict, other, src, note}})
 */
export function judgeFacts(facts, snippets) {
  const out = {};
  const put = (key, r, note) => { out[key] = { other: null, src: [], note, ...r }; };
  const snipsFor = (key) => usableSnippets(snippets, facts[key]?.src ?? [], facts.__name ?? '');

  if (facts.rooms && typeof facts.rooms.v === 'number' && facts.rooms.lvl !== 'A') {
    const s = snipsFor('rooms');
    put('rooms', judgeNumber(s, /\b(\d{2,4})\s+(?:rooms?|suites?|units?|accommodations?)\b/g, facts.rooms.v), 'independent snippet');
  }
  for (const key of ['kids_club', 'aqua_park']) {
    if (facts[key]?.v === true && facts[key].lvl !== 'A') {
      const s = snipsFor(key);
      const re = key === 'kids_club' ? /(?:kids|children'?s?|mini)['’]?\s*club/ : /aqua\s*park|water\s*park|waterpark|water\s*slides?/;
      const src = mentions(s, re);
      put(key, src.length ? { verdict: 'agree', src } : { verdict: 'unclear' }, 'independent snippet');
    }
  }
  if (facts.board && facts.board.lvl !== 'A') {
    const s = snipsFor('board');
    const ultra = mentions(s, /ultra\s*all[\s-]*inclusive/);
    const ai = mentions(s, /all[\s-]*inclusive/);
    if (facts.board.v === 'Ultra All Inclusive') put('board', ultra.length ? { verdict: 'agree', src: ultra } : { verdict: 'unclear' }, 'independent snippet');
    else if (facts.board.v === 'All Inclusive') {
      if (ultra.length) put('board', { verdict: 'disagree', other: 'Ultra All Inclusive', src: ultra }, 'independent snippet says ultra');
      else put('board', ai.length ? { verdict: 'agree', src: ai } : { verdict: 'unclear' }, 'independent snippet');
    }
  }
  if (facts.dining && facts.dining.lvl !== 'A') {
    const s = snipsFor('dining');
    const checks = { restaurants: /\b(\d{1,2})\s+(?:[a-z-]+\s+){0,2}restaurants?\b/g, bars: /\b(\d{1,2})\s+(?:[a-z-]+\s+){0,2}bars?\b/g };
    const verdicts = Object.entries(checks).filter(([t]) => facts.dining.v[t]).map(([t, re]) => [t, judgeNumber(s, re, facts.dining.v[t].n)]);
    if (verdicts.length) {
      const bad = verdicts.find(([, r]) => r.verdict === 'disagree');
      const good = verdicts.every(([, r]) => r.verdict === 'agree');
      if (bad) put('dining', { verdict: 'disagree', other: { [bad[0]]: bad[1].other }, src: bad[1].src }, `independent snippet counts ${bad[0]} differently`);
      else if (good) put('dining', { verdict: 'agree', src: uniq(verdicts.flatMap(([, r]) => r.src)).slice(0, 2) }, 'independent snippet');
      else put('dining', { verdict: 'unclear' }, 'no clear independent count');
    }
  }
  return out;
}
