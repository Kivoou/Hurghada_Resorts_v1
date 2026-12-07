#!/usr/bin/env node
/** Validate research files only; prints errors and a one-line summary (low output on purpose). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRecord } from './lib/research.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'research');
const pinned = new Set(JSON.parse(fs.readFileSync(path.join(dir, '../pinned.json'), 'utf8')).map((p) => p.osm_ref));
let records = 0; const errors = []; const warnings = [];
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')) : []) {
  for (const [ref, rec] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))) {
    records += 1;
    if (!pinned.has(ref)) errors.push(`${ref}: not pinned`);
    const r = validateRecord(ref, rec); errors.push(...r.errors); warnings.push(...r.warnings);
  }
}
for (const e of errors.slice(0, 20)) console.error(`✗ ${e}`);
if (process.argv.includes('--warnings')) for (const w of warnings) console.log(`⚠ ${w}`);
console.log(`${errors.length ? '✗' : '✓'} ${records} record(s) · ${errors.length} error(s) · ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
