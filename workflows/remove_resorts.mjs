/**
 * Removes resorts from the frozen list and keeps an audit trail.
 * Usage: node workflows/remove_resorts.mjs "hrg-021:duplicate of hrg-114" "hrg-045:no rating anywhere" ...
 * - drops the resort from pinned.json, its research record, its saved ratings and every id-keyed side
 *   file (SIDE_FILES in lib/registry.mjs: aliases, match review, HolidayCheck scrape), so no orphan entry is left behind;
 * - archives everything it dropped in workflows/removed_resorts.json (restorable);
 * - lists its OSM ref in workflows/excluded.json so docs/generated/SELECTION.md does not propose it again.
 * Remaining ids are NOT renumbered.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIDE_FILES } from './lib/registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = (p) => path.join(ROOT, p);
const read = (p, fallback) => (fs.existsSync(file(p)) ? JSON.parse(fs.readFileSync(file(p), 'utf8')) : fallback);
const write = (p, data, indent) => fs.writeFileSync(file(p), `${JSON.stringify(data, null, indent)}\n`);

const requests = process.argv.slice(2).map((a) => { const i = a.indexOf(':'); return { id: a.slice(0, i), reason: a.slice(i + 1) }; });
const pinned = read('workflows/pinned.json', []);
const ratings = read('workflows/ratings.json', {});
const hc = read('workflows/holidaycheck_manual.json', {});
const archive = read('workflows/removed_resorts.json', []);
const excluded = read('workflows/excluded.json', []);
const side = Object.fromEntries(SIDE_FILES.map(([key, p]) => [key, read(p, null)]));
const researchFiles = fs.readdirSync(file('workflows/research')).filter((f) => f.endsWith('.json'));
const research = Object.fromEntries(researchFiles.map((f) => [f, read(`workflows/research/${f}`, {})]));

for (const { id, reason } of requests) {
  const p = pinned.find((x) => x.id === id);
  if (!p) { console.log(`skip ${id}: not pinned`); continue; }
  const rec = { ...p, removed_at: new Date().toISOString(), reason, ratings: ratings[id] ?? null, holidaycheck: hc[p.osm_ref] ?? null, research: null };
  for (const f of researchFiles) if (research[f][p.osm_ref]) { rec.research = research[f][p.osm_ref]; delete research[f][p.osm_ref]; }
  for (const [key] of SIDE_FILES) {
    if (side[key]?.[id] === undefined) continue;
    rec[key] = side[key][id];
    delete side[key][id];
  }
  archive.push(rec);
  excluded.push({ osm_ref: p.osm_ref, id, name: p.name, reason });
  pinned.splice(pinned.indexOf(p), 1);
  delete ratings[id];
  delete hc[p.osm_ref];
  console.log(`removed ${id} ${p.name}: ${reason}`);
}
write('workflows/pinned.json', pinned, 1);
write('workflows/ratings.json', ratings, 2);
write('workflows/holidaycheck_manual.json', hc, 1);
write('workflows/removed_resorts.json', archive, 2);
write('workflows/excluded.json', excluded, 2);
for (const [key, p, indent] of SIDE_FILES) if (side[key]) write(p, side[key], indent);
for (const f of researchFiles) write(`workflows/research/${f}`, research[f], 2);
