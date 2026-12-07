#!/usr/bin/env node
/**
 * Import HolidayCheck + Tripadvisor ratings from a markdown table (one row per resort id)
 * into workflows/holidaycheck_manual.json and workflows/tripadvisor_manual.json (keyed by osm_ref).
 * Both files are REPLACED, so a corrected re-run fully supersedes the previous import.
 *
 * Accepts the compact files in workflows/ratings_import/ and the long Gemini table
 * (`| id | name | zone | HC | status | TA | status |`): cells are found by pattern, not by column.
 *   HC  x.x/6 (reviews[, recommend %])      TA  x.x/5 (reviews)      "Unmatched: reason" → skipped
 * Suspect rows are SKIPPED and reported: out-of-scale values, unknown ids, duplicate ids, and a
 * rating+count pair shared by two resorts of the same platform (a sign of one page used twice).
 *
 * Usage: node workflows/import_ratings.mjs <table.md> [YYYY-MM-DD]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [file, dateArg] = process.argv.slice(2);
if (!file) { console.error('usage: node workflows/import_ratings.mjs <table.md> [YYYY-MM-DD]'); process.exit(2); }
const checkedAt = dateArg ?? new Date().toISOString().slice(0, 10);
const pinned = JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/pinned.json'), 'utf8'));
const refOf = new Map(pinned.map((p) => [p.id, p.osm_ref]));

const RATING = /(\d(?:\.\d)?)\s*\/\s*([56])\s*\(\s*([\d,.]+)\s*(?:,\s*(\d+)\s*%)?\s*\)/;
const rows = new Map();
const skipped = [];
for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  const id = cells[0]?.replace(/`/g, '');
  if (!/^hrg-\d{3}$/.test(id ?? '')) continue;
  if (!refOf.has(id)) { skipped.push(`${id}: unknown id`); continue; }
  if (rows.has(id)) { skipped.push(`${id}: duplicate row, kept the first`); continue; }
  const row = { hc: null, ta: null };
  for (const cell of cells.slice(1)) {
    const m = cell.replace(/\*/g, '').match(RATING);
    if (!m) continue;
    const [, rating, scale, count, pct] = m;
    const key = scale === '6' ? 'hc' : 'ta';
    if (row[key]) continue;
    row[key] = { rating: Number(rating), count: Number(count.replace(/[,.]/g, '')), ...(pct ? { recommend_pct: Number(pct) } : {}) };
  }
  rows.set(id, row);
}

// plausibility: scale, integer counts, duplicate rating+count pairs across resorts
const MAX = { hc: 6, ta: 5 };
const pairs = { hc: new Map(), ta: new Map() };
for (const [id, row] of rows) for (const k of ['hc', 'ta']) {
  const v = row[k];
  if (!v) continue;
  if (!(v.rating >= 1 && v.rating <= MAX[k]) || !Number.isInteger(v.count) || v.count < 1) { skipped.push(`${id} ${k}: out of range ${JSON.stringify(v)}`); row[k] = null; continue; }
  const key = `${v.rating}|${v.count}`;
  pairs[k].set(key, [...(pairs[k].get(key) ?? []), id]);
}
for (const k of ['hc', 'ta']) for (const [key, ids] of pairs[k]) if (ids.length > 1) {
  skipped.push(`${ids.join(' + ')} ${k}: identical rating+count (${key.replace('|', ', ')} reviews), probably one page used twice, both skipped`);
  ids.forEach((id) => { rows.get(id)[k] = null; });
}

const out = { hc: {}, ta: {} };
for (const [id, row] of rows) {
  if (row.hc) out.hc[refOf.get(id)] = { ...row.hc, checked_at: checkedAt, seen_via: 'page', source: 'gemini', id };
  if (row.ta) out.ta[refOf.get(id)] = { ...row.ta, checked_at: checkedAt, seen_via: 'snippet', source: 'gemini', id };
}
const write = (name, data) => fs.writeFileSync(path.join(ROOT, name), JSON.stringify(data, null, 1) + '\n');
write('workflows/holidaycheck_manual.json', out.hc);
write('workflows/tripadvisor_manual.json', out.ta);

const missing = pinned.filter((p) => !rows.has(p.id)).map((p) => p.id);
console.log(`rows ${rows.size}/100 · HolidayCheck ${Object.keys(out.hc).length} · Tripadvisor ${Object.keys(out.ta).length}`);
if (missing.length) console.log(`no row for: ${missing.join(', ')}`);
for (const s of skipped) console.log(`skipped: ${s}`);
