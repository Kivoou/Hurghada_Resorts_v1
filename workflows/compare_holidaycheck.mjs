#!/usr/bin/env node
/**
 * Old (workflows/holidaycheck_manual.previous.json, the pasted AI values) vs new (workflows/holidaycheck_scraped.json)
 * → docs/generated/HC_COMPARISON.md with a per-resort table and summary statistics. Rating scale 1–6.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const old = read('workflows/holidaycheck_manual.previous.json');
const scraped = read('workflows/holidaycheck_scraped.json');
const master = read('src/data/resorts_master.json');
const live = read('workflows/holidaycheck_manual.json'); // what the app uses now

const stats = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, mean: s.reduce((a, b) => a + b, 0) / (s.length || 1), median: q(0.5), p90: q(0.9), max: s.at(-1) };
};
const f = (x, d = 2) => (x == null ? '–' : x.toFixed(d));

const rows = master.map((r) => {
  const o = old[r.osm_ref];
  const s = scraped[r.id];
  const n = s && !s.miss ? s : null;
  const round1 = (x) => Math.round(x * 10) / 10; // old values have one decimal: compare like with like
  const dr = o && n ? Math.round((round1(n.rating) - o.rating) * 100) / 100 : null;
  const dc = o && n && o.count ? (n.count - o.count) / o.count : null;
  return { id: r.id, name: r.name, o, n, miss: s?.miss, dr, dc };
});
const both = rows.filter((r) => r.o && r.n);
const abs = stats(both.map((r) => Math.abs(r.dr)));
const signed = both.reduce((a, r) => a + r.dr, 0) / (both.length || 1);
const same1 = both.filter((r) => Math.abs(r.dr) < 0.05).length;
const band = (lo, hi) => both.filter((r) => Math.abs(r.dr) >= lo && Math.abs(r.dr) < hi).length;
const cnt = stats(both.filter((r) => r.dc != null).map((r) => Math.abs(r.dc)));
const exactCount = both.filter((r) => r.o.count === r.n.count).length;
const recs = both.filter((r) => r.o.recommend_pct != null && r.n.recommend_pct != null);
const recAbs = stats(recs.map((r) => Math.abs(r.n.recommend_pct - r.o.recommend_pct)));
const onlyOld = rows.filter((r) => r.o && !r.n);
const onlyNew = rows.filter((r) => !r.o && r.n);
const neither = rows.filter((r) => !r.o && !r.n);

let md = `# HolidayCheck: old vs new values

_Old = pasted AI values (2026-12-07, \`holidaycheck_manual.previous.json\`). New = scraped from the hotel pages (\`holidaycheck_scraped.json\`). Scale 1–6._

## Summary

| Measure | Value |
|---|---|
| Resorts in the list | ${rows.length} |
| Old and new both available (compared) | ${both.length} |
| Only old (scraper found no page/rating) | ${onlyOld.length} |
| Only new (not in the old data) | ${onlyNew.length} |
| Neither | ${neither.length} |
| Rating identical (|Δ| < 0.05) | ${same1} (${Math.round((100 * same1) / (both.length || 1))} %) |
| |Δ| 0.05–0.1 / 0.1–0.3 / 0.3–0.5 / ≥ 0.5 | ${band(0.05, 0.1)} / ${band(0.1, 0.3)} / ${band(0.3, 0.5)} / ${band(0.5, 99)} |
| Mean |Δ| rating · median · 90th percentile · max | ${f(abs.mean)} · ${f(abs.median)} · ${f(abs.p90)} · ${f(abs.max)} |
| Mean signed Δ (new − old; negative = old was too high) | ${f(signed)} |
| Review count identical | ${exactCount} of ${both.length} |
| Review count: mean |relative change| · median · max | ${f(cnt.mean * 100, 1)} % · ${f(cnt.median * 100, 1)} % · ${f(cnt.max * 100, 0)} % |
| Recommendation %: mean |Δ| (n=${recs.length}) · max | ${f(recAbs.mean, 1)} · ${f(recAbs.max, 0)} pts |

## Largest rating differences

| Resort | Old | New | Δ | Matched HolidayCheck page |
|---|---|---|--:|---|
${[...both].sort((a, b) => Math.abs(b.dr) - Math.abs(a.dr)).slice(0, 15).map((r) => `| ${r.id.slice(4)} ${r.name} | ${r.o.rating} (${r.o.count}) | ${f(r.n.rating, 1)} (${r.n.count}) | ${r.dr > 0 ? '+' : ''}${f(r.dr)} | ${r.n.matched_name} |`).join('\n')}

## Old value, but the scraper found nothing (${onlyOld.length})

${onlyOld.map((r) => `- ${r.id.slice(4)} ${r.name}: old ${r.o.rating} (${r.o.count}). ${r.miss?.comment ?? 'not scraped'}${live[master.find((m) => m.id === r.id).osm_ref] ? ' Old value kept.' : ' **Old value dropped**: it is identical to another resort\'s page (a copy error in the pasted data).'}`).join('\n') || 'None.'}

## Not on HolidayCheck at all (${neither.length})

${neither.map((r) => `- ${r.id.slice(4)} ${r.name}: ${r.miss?.comment ?? 'not scraped'}`).join('\n') || 'None.'}

## Every resort

| # | Resort | Old | New | Δ | Count Δ | New HolidayCheck name |
|--:|---|---|---|--:|--:|---|
${rows.map((r) => `| ${r.id.slice(4)} | ${r.name} | ${r.o ? `${r.o.rating} (${r.o.count})` : '–'} | ${r.n ? `${f(r.n.rating, 1)} (${r.n.count})` : '–'} | ${r.dr == null ? '' : (r.dr > 0 ? '+' : '') + f(r.dr)} | ${r.dc == null ? '' : `${r.dc >= 0 ? '+' : ''}${Math.round(r.dc * 100)} %`} | ${r.n?.matched_name ?? ''} |`).join('\n')}
`;
fs.writeFileSync(path.join(ROOT, 'docs/generated/HC_COMPARISON.md'), md);
console.log(md.split('## Largest')[0]);
