#!/usr/bin/env node
/** Apply second-source audit results: node workflows/apply_audit.mjs audit-1-out.json [audit-2-out.json …] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyAudit } from './lib/research.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'research');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
const batches = Object.fromEntries(files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]));
const owner = (ref) => files.find((f) => batches[f][ref]);

const total = { agree: 0, disagree: 0, unclear: 0, upgraded: 0, skipped: 0 };
for (const auditFile of process.argv.slice(2)) {
  const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8'));
  for (const [ref, facts] of Object.entries(audit)) {
    const file = owner(ref);
    if (!file) { console.error(`✗ ${ref}: no research record`); continue; }
    const counts = applyAudit(batches[file], { [ref]: facts });
    for (const k of Object.keys(total)) total[k] += counts[k];
  }
}
for (const f of files) fs.writeFileSync(path.join(dir, f), `${JSON.stringify(batches[f], null, 2)}\n`);
console.log('audit applied:', JSON.stringify(total));
