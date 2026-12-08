/**
 * Appends the research finding from workflows/ta_aliases.json to the "why not used" comment of every
 * resort that still has no Tripadvisor rating. Makes no API calls. Usage: node workflows/apply_ta_notes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { explainMiss } from './fetch_ratings.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ratingsFile = path.join(ROOT, 'workflows/ratings.json');
const ratings = JSON.parse(fs.readFileSync(ratingsFile, 'utf8'));
const notes = JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows/ta_aliases.json'), 'utf8'));
let n = 0;
for (const [id, v] of Object.entries(notes)) {
  const miss = ratings[id]?.ta_miss;
  if (!miss || !v.note) continue;
  miss.comment = `${explainMiss(miss.reason)} Research: ${v.note}`;
  n += 1;
}
fs.writeFileSync(ratingsFile, `${JSON.stringify(ratings, null, 2)}\n`);
console.log(`updated ${n} comment(s)`);
