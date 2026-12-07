#!/usr/bin/env node
/** Merge an official-page report into the research files: node workflows/apply_official.mjs report.json */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyOfficial } from './lib/official.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'research');
const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
const batches = Object.fromEntries(files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]));
const NEW = 'batch-05-official.json';
batches[NEW] ??= {};

const total = { confirmed: 0, added: 0, overridden: 0, resorts: 0 };
for (const [ref, entry] of Object.entries(report)) {
  const file = files.find((f) => batches[f][ref]) ?? NEW;
  const c = applyOfficial(batches[file], { [ref]: entry });
  for (const k of Object.keys(total)) total[k] += c[k];
}
for (const [f, data] of Object.entries(batches)) {
  if (f === NEW && !Object.keys(data).length) continue;
  fs.writeFileSync(path.join(dir, f), `${JSON.stringify(data, null, 2)}\n`);
}
console.log('official facts applied:', JSON.stringify(total));
