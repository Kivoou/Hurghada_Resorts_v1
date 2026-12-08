#!/usr/bin/env node
/**
 * Data-quality gate. Runs at the end of `npm run data` (build_data.mjs) and on its own as `npm run dq`.
 *
 *   • Hard rules (lib/dq.mjs): any violation prints it and exits 1, so CI and every rebuild path fail.
 *   • Writes docs/generated/DATA_QUALITY.md  (scorecard, findings, lineage manifest, data catalogue)
 *     and   docs/generated/DATA_DICTIONARY.md (every field of the dataset: type, constraint, meaning, fill rate).
 *
 * Deterministic by design (checked by `npm run check:drift`): no wall-clock time, no machine paths;
 * time-based measures are taken relative to the data version date. API call ledgers are operational
 * logs, not data inputs, and are left out of the lineage manifest.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DATA_FILES } from './lib/registry.mjs';
import { validateRecord } from './lib/research.mjs';
import {
  hardRuleViolations, unregisteredFiles, platformAgreement, disagreementOutliers, thinRatings, share,
  THIN_REVIEWS, OUTLIER_SPREAD, OUTLIER_MIN_REVIEWS,
} from './lib/dq.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.join(ROOT, p);
const read = (p, fallback) => (fs.existsSync(rel(p)) ? JSON.parse(fs.readFileSync(rel(p), 'utf8')) : fallback);
const pct = (x) => `${Math.floor((x.n / x.of) * 1000) / 10} %`; // floor: never round up past a target
const frac = (x) => `${x.n} / ${x.of}`;

// ---- load
const master = read('src/data/resorts_master.json', []);
const meta = read('src/data/meta.json', {});
const schema = read('schema/resort.schema.json', {});
const asOf = String(meta.data_version ?? '').slice(0, 10);
const researchDir = 'workflows/research';
const researchFiles = fs.readdirSync(rel(researchDir)).filter((f) => f.endsWith('.json')).sort();
const research = {};
for (const f of researchFiles) Object.assign(research, read(`${researchDir}/${f}`, {}));

const data = {
  master,
  pinned: read('workflows/pinned.json', []),
  ratings: read('workflows/ratings.json', {}),
  removed: read('workflows/removed_resorts.json', []),
  excluded: read('workflows/excluded.json', []),
  idKeyed: Object.fromEntries(DATA_FILES.filter((f) => f.key === 'id' && f.role !== 'archive').map((f) => [f.path, read(f.path, {})])),
  refKeyed: { 'workflows/holidaycheck_manual.json': read('workflows/holidaycheck_manual.json', {}), [researchDir]: research },
};

// ---- hard rules
const listFiles = (dir) => fs.readdirSync(rel(dir), { withFileTypes: true }).flatMap((e) => {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) return e.name === 'ta_probe' ? [] : listFiles(p); // ta_probe/: git-ignored raw API output
  return /\.(json|md|csv)$/.test(e.name) ? [p] : [];
});
const dataFiles = [...listFiles('workflows').filter((p) => !p.endsWith('.mjs')), ...listFiles('exports'), 'src/data/resorts_master.json', 'src/data/meta.json'];
const violations = [
  ...hardRuleViolations(data),
  ...unregisteredFiles(dataFiles, DATA_FILES).map((f) => ({ rule: 'catalogue', msg: `${f} is not registered in workflows/lib/registry.mjs` })),
  ...DATA_FILES.filter((f) => !fs.existsSync(rel(f.path))).map((f) => ({ rule: 'catalogue', msg: `registered file ${f.path} does not exist` })),
];

// ---- soft metrics
const has = (k) => (r) => r[k] != null;
const completeness = [
  ['Tripadvisor rating', share(master, has('ta_rating')), 1.0],
  ['HolidayCheck rating', share(master, has('hc_rating')), 0.95],
  ['Google rating', share(master, has('google_rating')), 0.95],
  ['Composite score', share(master, has('composite_score')), 0.98],
  ['Researched (facts + guest points)', share(master, (r) => r.research != null), 1.0],
  ['Website', share(master, has('website')), 0.9],
];
const agreement = platformAgreement(master);
const outliers = disagreementOutliers(master);
const thin = thinRatings(master);
const unverified = master.filter((r) => (r.match_unverified ?? []).length);

const warnClasses = {};
const gradingFindings = [];
for (const [ref, rec] of Object.entries(research)) {
  for (const w of validateRecord(ref, rec, asOf).warnings) {
    const cls = w.replace(/^[^:]+: /, '').replace(/\[\d+\]/g, '[i]').replace(/only \d+/, 'only N').replace(/\(.*\)/, '(…)')
      .replace(/^facts\.[a-z_]+: /, 'facts.*: ');
    warnClasses[cls] = (warnClasses[cls] ?? 0) + 1;
    if (/level A|duplicate source/.test(w)) gradingFindings.push(w);
  }
}
const idByRef = Object.fromEntries(master.map((r) => [r.osm_ref, r.id]));

// Lineage: content hash of every registered input (sources, snapshots, archives; not ledgers, not outputs).
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
const hashOf = (p) => (p.endsWith('/')
  ? sha(fs.readdirSync(rel(p)).filter((f) => !fs.statSync(rel(p + f)).isDirectory()).sort().map((f) => `${f}:${sha(fs.readFileSync(rel(p + f)))}`).join('\n'))
  : sha(fs.readFileSync(rel(p))));
const countOf = (p) => {
  if (p.endsWith('/')) return `${fs.readdirSync(rel(p)).filter((f) => f.endsWith('.json') || f.endsWith('.md')).length} files`;
  if (!p.endsWith('.json')) return '–';
  const j = read(p, null);
  if (Array.isArray(j)) return `${j.length} records`;
  if (j && typeof j === 'object') return `${Object.keys(j).filter((k) => !k.startsWith('_')).length} keys`;
  return '–';
};
const lineage = DATA_FILES.filter((f) => f.role !== 'ledger' && f.role !== 'output' && fs.existsSync(rel(f.path)))
  .map((f) => ({ ...f, hash: hashOf(f.path), count: countOf(f.path) }));

// ---- report
const tick = (ok) => (ok ? '✅' : '⚠️');
const md = `# Data quality report

_Generated by \`npm run data\` (\`workflows/dq_check.mjs\`). Data version \`${meta.data_version}\`. Do not edit by hand._
Rules: \`workflows/lib/dq.mjs\`. Strategy and targets: \`docs/QUALITY_PLAN.md\`.

## 1. Hard rules (block the build)

| Rule | What it guarantees | Result |
|---|---|---|
| identity | unique ids and OSM refs; pinned list ↔ dataset bijection | ${violations.some((v) => v.rule === 'identity') ? '❌' : '✅'} |
| referential | every keyed side file points at a live resort; removed resorts stay removed | ${violations.some((v) => v.rule === 'referential') ? '❌' : '✅'} |
| uniqueness | one Tripadvisor listing, Google place and HolidayCheck page per resort | ${violations.some((v) => v.rule === 'uniqueness') ? '❌' : '✅'} |
| validity | ratings inside each scale; counts non-negative integers; rating ⇔ count | ${violations.some((v) => v.rule === 'validity') ? '❌' : '✅'} |
| lineage | every rating carries its fetch evidence (time or page URL) | ${violations.some((v) => v.rule === 'lineage') ? '❌' : '✅'} |
| reproducible | every composite score equals the scoring model applied to stored inputs | ${violations.some((v) => v.rule === 'reproducible') ? '❌' : '✅'} |
| catalogue | every data file is registered (purpose, key, producer) | ${violations.some((v) => v.rule === 'catalogue') ? '❌' : '✅'} |
| schema | every record passes \`schema/resort.schema.json\` (checked by the build) | ✅ |

${violations.length ? `**${violations.length} violation(s):**\n\n${violations.map((v) => `- \`${v.rule}\` ${v.msg}`).join('\n')}\n` : '**0 violations.**'}

## 2. Scorecard (soft metrics, tracked against targets)

| Dimension | Measure | Value | Target | |
|---|---|---:|---:|---|
${completeness.map(([label, s, target]) => `| Completeness | ${label} | ${frac(s)} (${pct(s)}) | ${Math.round(target * 100)} % | ${tick(s.n / s.of >= target)} |`).join('\n')}
${agreement.map((a) => `| Accuracy (proxy) | Agreement ${a.pair}, Pearson r (n = ${a.n}) | ${a.pearson ?? '–'} | ≥ 0.70 | ${tick((a.pearson ?? 0) >= 0.7)} |`).join('\n')}
| Accuracy (proxy) | Strong platform disagreements (Δ ≥ ${OUTLIER_SPREAD}, ≥ ${OUTLIER_MIN_REVIEWS} reviews each) | ${outliers.length} | 0 unexplained | ${tick(!outliers.length)} |
| Accuracy | Doubtful platform matches (excluded from score) | ${unverified.length} | 0 | ${tick(!unverified.length)} |
| Reliability | Platform values on < ${THIN_REVIEWS} reviews (resorts) | ${thin.length} (${new Set(thin.map((t) => t.id)).size}) | flagged in UI | ⚠️ |
| Evidence | Level-A facts failing the grading rule, duplicate sources | ${gradingFindings.length} | 0 | ${tick(!gradingFindings.length)} |

## 3. Findings to review

### 3.1 Strong platform disagreements
Two well-reviewed platforms differ by ≥ ${OUTLIER_SPREAD} on the normalised 0–1 scale. Either a genuinely polarising resort or a wrong-hotel match: check the listings.

${outliers.length ? `| Resort | Δ | Platforms |\n|---|---:|---|\n${outliers.map((o) => `| ${o.id} ${o.name} | ${o.spread} | ${o.detail} |`).join('\n')}` : 'None.'}

### 3.2 Doubtful matches (\`workflows/match_review.json\`)
${unverified.map((r) => `- ${r.id} ${r.name}: ${r.match_unverified.join(', ')}`).join('\n') || 'None.'}

### 3.3 Thin ratings (< ${THIN_REVIEWS} reviews)
${thin.map((t) => `${t.id} ${t.platform} (${t.count})`).join(' · ') || 'None.'}

### 3.4 Evidence grading
${gradingFindings.map((w) => { const [ref, ...rest] = w.split(': '); return `- ${idByRef[ref] ?? ref}: ${rest.join(': ')}`; }).join('\n') || 'None.'}

### 3.5 Research validator warnings by class (as of ${asOf})

| Warning | Count |
|---|---:|
${Object.entries(warnClasses).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => `| ${k} | ${n} |`).join('\n')}

## 4. Lineage manifest

Content hashes (SHA-256, 12 hex) of every input this data version was built from. A changed hash with an
unchanged data version means the build was not re-run. Ledgers (API call logs) are operational and excluded.

| Input | Role | Key | Size | Hash |
|---|---|---|---|---|
${lineage.map((f) => `| \`${f.path}\` | ${f.role} | ${f.key} | ${f.count} | \`${f.hash}\` |`).join('\n')}

## 5. Data catalogue

| File | Role | Key | Producer | Purpose |
|---|---|---|---|---|
${DATA_FILES.map((f) => `| \`${f.path}\` | ${f.role} | ${f.key} | ${f.producer} | ${f.description} |`).join('\n')}
`;

// ---- data dictionary (from the schema + fill rates)
const typeOf = (n) => [n.type].flat().filter(Boolean).join(' \\| ') || (n.enum ? 'enum' : '–');
const constraint = (n) => [
  n.enum && `one of ${n.enum.map((x) => (x === null ? 'null' : `\`${x}\``)).join(', ')}`,
  n.pattern && `pattern \`${n.pattern}\``,
  n.minimum !== undefined && `≥ ${n.minimum}`,
  n.maximum !== undefined && `≤ ${n.maximum}`,
  n.items?.enum && `items: ${n.items.enum.map((x) => `\`${x}\``).join(', ')}`,
  n.additionalProperties === false && n.properties && `closed object (${Object.keys(n.properties).length} fields)`,
].filter(Boolean).join('; ') || '–';
const filled = (k) => master.filter((r) => r[k] != null && !(Array.isArray(r[k]) && !r[k].length)).length;
const props = Object.entries(schema.properties ?? {});
const documented = props.filter(([, n]) => n.description).length;
const dict = `# Data dictionary — \`src/data/resorts_master.json\`

_Generated by \`npm run data\` from \`schema/resort.schema.json\`. Data version \`${meta.data_version}\`. Do not edit by hand: change the schema._

One record per resort, ${master.length} records. ${documented} of ${props.length} fields documented in the schema.
Evidence levels: \`docs/data/RUBRICS.md\`. Required fields: ${(schema.required ?? []).length} of ${props.length}.

| Field | Type | Constraint | Filled | Meaning |
|---|---|---|---:|---|
${props.map(([k, n]) => `| \`${k}\` | ${typeOf(n)} | ${constraint(n)} | ${filled(k)} / ${master.length} | ${(n.description ?? '_undocumented_').replace(/\|/g, '\\|')} |`).join('\n')}
`;

fs.mkdirSync(rel('docs/generated'), { recursive: true });
fs.writeFileSync(rel('docs/generated/DATA_QUALITY.md'), md);
fs.writeFileSync(rel('docs/generated/DATA_DICTIONARY.md'), dict);

if (violations.length) {
  console.error(`✗ data quality: ${violations.length} hard-rule violation(s)\n  ${violations.slice(0, 20).map((v) => `${v.rule}: ${v.msg}`).join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ data quality: 0 hard-rule violations · ${outliers.length} disagreement(s) · ${thin.length} thin rating(s) · ${gradingFindings.length} grading finding(s) · ${documented}/${props.length} fields documented`);
