#!/usr/bin/env node
/**
 * Read each resort's OWN website and write a short evidence report (no page text kept).
 *   node workflows/read_official.mjs [--out=report.json] [--only=hrg-001,hrg-002] [--known=urls.json]
 * Discovery: the OSM/research website if known, else a Bing search for the hotel's name.
 * Then: apply with  node workflows/apply_official.mjs report.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bingUrls, distinctiveWord, extractFacts, fetchText, htmlToText, isOfficialCandidate, looksLikeHotelPage, mentionsNamePhrase, urlMatchesResort, usefulLinks } from './lib/official.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const out = arg('out') ?? path.join(ROOT, 'official-report.json');
const only = arg('only')?.split(',');
const loose = process.argv.includes('--loose'); // second pass: accept a site by what its page says, not by its URL
const resorts = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/resorts_master.json'), 'utf8'));
const report = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AREA = { 'El Gouna': 'El Gouna', 'Hurghada North': 'Hurghada', 'Hurghada Downtown': 'Hurghada', 'Hurghada South': 'Hurghada', 'Sahl Hasheesh': 'Sahl Hasheesh', 'Makadi Bay': 'Makadi Bay', 'Soma Bay': 'Soma Bay', Safaga: 'Safaga' };

async function findOfficial(resort) {
  if (resort.website && isOfficialCandidate(resort.website)) return { url: resort.website, how: 'known' };
  for (const query of [`"${resort.name}" ${AREA[resort.zone]} Egypt hotel official website`, `${resort.name} ${AREA[resort.zone]} official site`]) {
    const { urls } = await bingUrls(query);
    await sleep(1500);
    const hit = urls.find((u) => isOfficialCandidate(u) && urlMatchesResort(u, resort.name));
    if (hit) return { url: hit, how: 'search' };
    if (loose) {
      for (const u of urls.filter(isOfficialCandidate).slice(0, 5)) {
        try {
          const page = await fetchText(u);
          const text = page.html ? htmlToText(page.html) : '';
          if (looksLikeHotelPage(text, resort.name) && mentionsNamePhrase(text, resort.name)) return { url: u, how: 'search, verified by page content' };
        } catch { /* next */ }
        await sleep(500);
      }
    }
    // a chain's own site (e.g. pickalbatros.com) lists resorts on deeper pages: look for a link containing the resort's word
    const word = distinctiveWord(resort.name);
    const nameWords = resort.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    for (const u of urls.filter((x) => isOfficialCandidate(x) && nameWords.some((w) => new URL(x).host.includes(w))).slice(0, 2)) {
      try {
        const page = await fetchText(u);
        const link = [...page.html.matchAll(/<a[^>]+href="([^"#]+)"/gi)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), u).href; } catch { return null; } })
          .find((l) => l && word && new URL(l).host === new URL(u).host && new URL(l).pathname.toLowerCase().replace(/[^a-z0-9]/g, '').includes(word));
        if (link) return { url: link, how: 'chain site' };
      } catch { /* try next */ }
    }
  }
  return null;
}

let done = 0;
for (const resort of resorts) {
  if (only && !only.includes(resort.id)) continue;
  const prev = report[resort.osm_ref];
  if (loose ? !(!prev || (!prev.page && prev.result === 'no official page found')) : prev?.checked) continue; // resume support
  const entry = { id: resort.id, name: resort.name, checked: true };
  try {
    const found = await findOfficial(resort);
    if (!found) entry.result = 'no official page found';
    else {
      const first = await fetchText(found.url);
      const texts = [];
      let pages = [];
      if (first.html) {
        texts.push(htmlToText(first.html));
        pages = [first.finalUrl ?? found.url];
        for (const link of usefulLinks(first.html, first.finalUrl ?? found.url)) {
          await sleep(500);
          try { const p = await fetchText(link); if (p.html) { texts.push(htmlToText(p.html)); pages.push(link); } } catch { /* skip page */ }
        }
      }
      if (texts.length && !texts.some((t) => looksLikeHotelPage(t, resort.name))) { texts.length = 0; pages = []; entry.skipped = 'page does not look like this hotel'; }
      entry.page = first.finalUrl ?? found.url;
      entry.how = found.how;
      entry.pages_read = pages.length;
      entry.status = first.status;
      // facts must be unambiguous across all pages read; combine per key, conflicting values are dropped
      const merged = {};
      const conflicts = new Set();
      for (const t of texts) for (const [k, v] of Object.entries(extractFacts(t))) {
        if (k in merged && JSON.stringify(merged[k]) !== JSON.stringify(v)) conflicts.add(k);
        else merged[k] = v;
      }
      for (const k of conflicts) delete merged[k];
      entry.facts = merged;
      entry.result = pages.length ? `${Object.keys(merged).length} facts from ${pages.length} page(s)` : (entry.skipped ?? `page not readable (HTTP ${first.status})`);
      if (!pages.length) delete entry.page;
    }
  } catch (error) {
    entry.result = `error: ${error.message}`;
    entry.checked = false; // retry next run
  }
  report[resort.osm_ref] = entry;
  fs.writeFileSync(out, `${JSON.stringify(report, null, 1)}\n`);
  done += 1;
  console.log(`${resort.id} ${resort.name.slice(0, 38).padEnd(38)} ${entry.result}${entry.page ? ` · ${new URL(entry.page).host}` : ''}`);
  await sleep(1000);
}
console.log(`done: ${done} resorts → ${path.relative(ROOT, out)}`);
