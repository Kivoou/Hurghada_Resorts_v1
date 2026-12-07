#!/usr/bin/env node
/**
 * Second-source check for all researched resorts via Bing result text (no model needed).
 *   node workflows/second_source.mjs --out=audit-bulk.json   then   node workflows/apply_audit.mjs audit-bulk.json
 * Two queries per resort; judged by workflows/lib/second.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unwrapBing } from './lib/official.mjs';
import { judgeFacts } from './lib/second.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const out = arg('out') ?? path.join(ROOT, 'audit-bulk.json');
const resorts = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/resorts_master.json'), 'utf8')).filter((r) => r.research);
const result = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const AREA = { 'El Gouna': 'El Gouna', 'Hurghada North': 'Hurghada', 'Hurghada Downtown': 'Hurghada', 'Hurghada South': 'Hurghada', 'Sahl Hasheesh': 'Sahl Hasheesh', 'Makadi Bay': 'Makadi Bay', 'Soma Bay': 'Soma Bay', Safaga: 'Safaga' };

async function snippets(query) {
  const res = await fetch(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en`, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(25000) });
  const html = await res.text();
  const items = [];
  for (const block of html.matchAll(/<li class="b_algo"[\s\S]*?<\/li>/g)) {
    const href = block[0].match(/<a[^>]+href="(https?:\/\/[^"]+)"/)?.[1];
    if (!href) continue;
    const text = block[0].replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0183;|&middot;/g, ' ').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/\s+/g, ' ').toLowerCase();
    items.push({ url: unwrapBing(href), text });
  }
  return items;
}

let n = 0;
for (const r of resorts) {
  if (result[r.osm_ref]) continue;
  const facts = { ...r.research.facts, __name: r.name };
  const base = `"${r.name}" ${AREA[r.zone]}`;
  try {
    const pool = [...await snippets(`${base} number of rooms restaurants bars all inclusive`), ...(await sleep(1500), await snippets(`${base} kids club aqua park water slides`))];
    const verdicts = judgeFacts(facts, pool);
    result[r.osm_ref] = verdicts;
    const c = Object.values(verdicts).reduce((a, v) => ((a[v.verdict] = (a[v.verdict] ?? 0) + 1), a), {});
    console.log(`${r.id} ${r.name.slice(0, 34).padEnd(34)} ${JSON.stringify(c)}`);
  } catch (error) { console.log(`${r.id} error: ${error.message}`); continue; }
  fs.writeFileSync(out, `${JSON.stringify(result, null, 1)}\n`);
  n += 1;
  await sleep(1500);
}
console.log(`done: ${n} resorts → ${path.relative(ROOT, out)}`);
