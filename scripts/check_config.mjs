#!/usr/bin/env node
/**
 * Configuration check: every GitHub workflow / composite action / Dependabot file is valid YAML with the expected top-level
 * keys, and every JSON config parses. An invalid workflow file silently disables CI, so this runs in
 * `npm run check` (before anything is pushed), not only on GitHub.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const problems = [];
const actionDirs = fs.existsSync(path.join(ROOT, '.github/actions'))
  ? fs.readdirSync(path.join(ROOT, '.github/actions')).map((d) => `.github/actions/${d}`) : [];
const yamlFiles = ['.github/workflows', '.github', ...actionDirs]
  .flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => /\.ya?ml$/.test(f)).map((f) => `${d}/${f}`));
for (const f of yamlFiles) {
  let doc;
  try { doc = parse(fs.readFileSync(path.join(ROOT, f), 'utf8'), { strict: true, uniqueKeys: true }); } catch (e) { problems.push(`${f}: ${e.message.split('\n')[0]}`); continue; }
  if (f.includes('/workflows/')) {
    for (const key of ['name', 'on', 'jobs']) if (!(key in (doc ?? {}))) problems.push(`${f}: missing top-level "${key}"`);
    for (const [job, def] of Object.entries(doc?.jobs ?? {})) if (!def['runs-on'] && !def.uses) problems.push(`${f}: job "${job}" has no runs-on`);
  } else if (f.startsWith('.github/actions/')) {
    if (doc?.runs?.using !== 'composite' || !Array.isArray(doc?.runs?.steps)) problems.push(`${f}: must be a composite action with runs.steps`);
    for (const [i, st] of (doc?.runs?.steps ?? []).entries()) if (st.run && !st.shell) problems.push(`${f}: step ${i + 1} has run but no shell`);
  } else if (f.endsWith('dependabot.yml') && doc?.version !== 2) problems.push(`${f}: version must be 2`);
}
for (const f of ['package.json', '.oxlintrc.json', 'schema/resort.schema.json']) {
  try { JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { problems.push(`${f}: ${e.message}`); }
}
for (const p of problems) console.error(`✗ ${p}`);
console.log(`${problems.length ? '✗' : '✓'} config: ${yamlFiles.length} YAML + 3 JSON files · ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
