/**
 * Pins every resort that qualifies by the selection rules but is not yet in workflows/pinned.json,
 * giving it the next free id (north → south). Existing ids and order never change.
 * Usage: node workflows/pin_new_candidates.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectResorts, loadSnapshot } from './select_resorts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(ROOT, 'workflows/pinned.json');
const pinned = JSON.parse(fs.readFileSync(file, 'utf8'));
const known = new Set(pinned.map((p) => p.osm_ref));
const { selected } = selectResorts(loadSnapshot());
let next = Math.max(...pinned.map((p) => Number(p.id.slice(4)))) + 1;
const added = selected.filter((s) => !known.has(s.osm_ref)).sort((a, b) => b.center.lat - a.center.lat);
for (const s of added) {
  pinned.push({ id: `hrg-${String(next++).padStart(3, '0')}`, osm_ref: s.osm_ref, name: s.name, geo: { lat: s.center.lat, lng: s.center.lng } });
}
fs.writeFileSync(file, `${JSON.stringify(pinned, null, 1)}\n`);
console.log(`pinned ${added.length} new resort(s); list now ${pinned.length}`);
