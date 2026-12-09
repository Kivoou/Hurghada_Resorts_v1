#!/usr/bin/env node
/**
 * Compact CI summary (≤ 60 lines, plan §9.3) from xcresult bundles and logs; exports ≤ 12 screenshots downsized
 * to ≤ 1000 px for the visual QA loop. Usage: summarize.mjs <build-dir> <status>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [dir, status] = process.argv.slice(2);
const out = [];
const run = (args) => { try { return execFileSync('xcrun', args, { encoding: 'utf8', maxBuffer: 64 << 20 }); } catch { return null; } };
const result = path.join(dir, 'Test.xcresult');
out.push(`## iOS CI — ${status === '0' ? '✅ green' : '❌ red'}`);

if (fs.existsSync(result)) {
  const build = run(['xcresulttool', 'get', 'build-results', '--path', result]);
  if (build) {
    const b = JSON.parse(build);
    const errors = [...new Map((b.errors ?? []).map((e) => [`${e.message}`, e])).values()].slice(0, 20);
    out.push(`Build: ${b.errorCount ?? errors.length} errors · ${b.warningCount ?? 0} warnings`);
    for (const e of errors) out.push(`- ✗ ${(e.sourceURL ?? '').replace(/^.*\/ios\//, 'ios/').replace(/#.*$/, '')} ${e.message}`.slice(0, 240));
  }
  const tests = run(['xcresulttool', 'get', 'test-results', 'summary', '--path', result]);
  if (tests) {
    const t = JSON.parse(tests);
    out.push(`Tests: ${t.passedTests ?? 0} passed · ${t.failedTests ?? 0} failed · ${t.skippedTests ?? 0} skipped (${t.result ?? '?'})`);
    for (const f of (t.testFailures ?? []).slice(0, 15)) out.push(`- ✗ ${f.testName}: ${(f.failureText ?? '').replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  const shots = path.join(dir, 'screens');
  if (run(['xcresulttool', 'export', 'attachments', '--path', result, '--output-path', shots]) !== null) {
    const manifest = path.join(shots, 'manifest.json');
    const files = fs.existsSync(manifest)
      ? JSON.parse(fs.readFileSync(manifest, 'utf8')).flatMap((t) => (t.attachments ?? []).map((a) => [a.exportedFileName, a.suggestedHumanReadableName]))
      : [];
    let n = 0;
    for (const [file, name] of files) {
      if (!file || !/\.png$/i.test(file) || n >= 12) continue;
      const target = path.join(shots, `${String(name ?? file).replace(/[^\w.-]+/g, '_').replace(/_\d+_[\w-]+(?=\.png$)/, '')}`);
      try { fs.renameSync(path.join(shots, file), target); execFileSync('sips', ['-Z', '1000', target], { stdio: 'ignore' }); n += 1; } catch { /* keep going */ }
    }
    for (const f of fs.readdirSync(shots)) if (!/\.png$/i.test(f) || fs.statSync(path.join(shots, f)).size > 2 << 20) fs.rmSync(path.join(shots, f), { force: true });
    out.push(`Screenshots: ${fs.readdirSync(shots).length} (artifact ios-screens)`);
  }
}
for (const log of ['core-tests.log', 'archive.log']) {
  const file = path.join(dir, log);
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const errs = [...new Set(text.split('\n').filter((l) => /error:|✘|failed/.test(l)))].slice(0, 10);
  if (errs.length) out.push(`${log}:`, ...errs.map((l) => `- ${l.trim().slice(0, 220)}`));
}
const ipa = path.join(dir, 'HurghadaResorts.ipa');
if (fs.existsSync(ipa)) out.push(`IPA: ${(fs.statSync(ipa).size / 1024).toFixed(0)} kB`);
console.log(out.slice(0, 60).join('\n'));
