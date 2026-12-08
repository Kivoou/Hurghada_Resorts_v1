#!/usr/bin/env node
/**
 * Overwrites workflows/holidaycheck_manual.json with the scraped HolidayCheck values.
 *  - The ORIGINAL file is copied once to workflows/holidaycheck_manual.previous.json (never overwritten again),
 *    so the old-vs-new comparison always has the real "before".
 *  - Resorts the scraper matched get the new value (rating rounded to 1 decimal, exact value kept as rating_exact).
 *  - Resorts the scraper did NOT match keep their old value, flagged scrape_miss, so nothing is lost silently.
 * Then run `npm run data` (or this script's rebuild) and `npm run hc:compare`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = (p) => path.join(ROOT, p);
const scraped = JSON.parse(fs.readFileSync(file('workflows/holidaycheck_scraped.json'), 'utf8'));
const current = JSON.parse(fs.readFileSync(file('workflows/holidaycheck_manual.json'), 'utf8'));
if (!fs.existsSync(file('workflows/holidaycheck_manual.previous.json'))) {
  fs.writeFileSync(file('workflows/holidaycheck_manual.previous.json'), `${JSON.stringify(current, null, 1)}\n`);
}
const today = new Date().toISOString().slice(0, 10);
const next = {};
let replaced = 0; let added = 0; let kept = 0;
for (const [ref, old] of Object.entries(current)) next[ref] = old; // start from everything we have
for (const [id, s] of Object.entries(scraped)) {
  if (s.miss) {
    if (next[s.osm_ref]) { next[s.osm_ref] = { ...next[s.osm_ref], scrape_miss: s.miss.reason }; kept += 1; }
    continue;
  }
  const had = Boolean(current[s.osm_ref]);
  next[s.osm_ref] = {
    rating: Math.round(s.rating * 10) / 10,
    rating_exact: s.rating,
    count: s.count,
    ...(s.recommend_pct != null ? { recommend_pct: s.recommend_pct } : {}),
    checked_at: s.scraped_at.slice(0, 10) || today,
    seen_via: 'page',
    source: 'holidaycheck-scrape',
    id,
    url: s.url,
  };
  if (had) replaced += 1; else added += 1;
}
fs.writeFileSync(file('workflows/holidaycheck_manual.json'), `${JSON.stringify(next, null, 1)}\n`);
console.log(`HolidayCheck values: ${replaced} overwritten, ${added} new, ${kept} old value kept (scraper found no match). Original saved in workflows/holidaycheck_manual.previous.json`);
