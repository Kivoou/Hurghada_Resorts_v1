#!/usr/bin/env node
/**
 * iOS architecture / safety guard (ios/docs/PLAN.md Appendix B). Line-based checks over Swift sources; an exception
 * needs `// guard:allow <reason>` on the same line. `--self-test` proves every rule fires on a negative sample.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const IOS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (f) => path.relative(IOS, f).replaceAll('\\', '/');
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n);
  return fs.statSync(p).isDirectory() ? walk(p) : [p];
}) : []);

const strip = (line) => line.replace(/\/\/.*$/, '').replace(/"(?:[^"\\]|\\.)*"/g, '""');
const allowed = (line) => /\/\/ guard:allow\b/.test(line);
const isTest = (file) => /(^|\/)Tests\//.test(file);

/** [id, applies(file), test(strippedLine, rawLine, file) → message | null] */
const RULES = [
  ['B-01', (f) => f.startsWith('Packages/ResortCore/Sources/'), (l) =>
    (/^\s*import\s+(?!Foundation\b)\w+/.test(l) && 'ResortCore imports Foundation only')
    || (/#if\s+(canImport\(UIKit\)|DEBUG)/.test(l) && 'no platform or DEBUG branches in ResortCore')
    || (/\bDate\(\)|Locale\.current|localizedLowercase|lowercased\(with:|\.folding\(|\.formatted\(\)/.test(l) && 'clock/locale-dependent API in ResortCore')],
  ['B-02', (f) => f.endsWith('.swift') && !isTest(f), (l, _r, f) => {
    const m = /^\s*import\s+(MapKit|Charts|AppIntents|CoreSpotlight|FoundationModels|MetricKit|UserNotifications|BackgroundTasks|WidgetKit|TipKit)\b/.exec(l);
    if (!m) return null;
    const ok = {
      MapKit: ['App/Sources/Features/Map/', 'App/Sources/Features/Detail/'],
      Charts: ['App/Sources/Features/Insights/'],
      AppIntents: ['App/Sources/Platform/', 'Widgets/'],
      CoreSpotlight: ['App/Sources/Platform/'],
      FoundationModels: ['App/Sources/Features/Search/'],
      MetricKit: ['App/Sources/Platform/'],
      UserNotifications: ['App/Sources/Platform/'],
      BackgroundTasks: ['App/Sources/Platform/'],
      WidgetKit: ['Widgets/', 'App/Sources/Platform/'],
      TipKit: ['App/Sources/Main/', 'App/Sources/Shared/'],
    }[m[1]];
    return ok.some((p) => f.startsWith(p)) ? null : `${m[1]} only in ${ok.join(', ')}`;
  }],
  ['B-03', (f) => f.startsWith('Packages/ResortDesign/') || f.startsWith('Widgets/'), (l, _r, f) =>
    (/^\s*(@testable\s+)?import\s+HurghadaResorts\b/.test(l) && 'design/widgets must not import the app')
    || (f.startsWith('Widgets/') && /\bBundleLoader\b|ResortBundle\.json/.test(l) && 'widgets never load the full bundle')],
  ['B-04', (f) => f.endsWith('.swift') && !isTest(f), (l) => {
    const m = /\b(ObservableObject|@Published|@StateObject|@ObservedObject|NavigationView|\.foregroundColor\(|\.cornerRadius\(|AnyView\(|DispatchQueue|Task\.detached|@unchecked Sendable|nonisolated\(unsafe\)|\bprint\(|NSLog\()/.exec(l)
      ?? /\.onAppear\s*\{\s*Task\s*\{/.exec(l);
    return m ? `forbidden API ${m[0].trim()}` : null;
  }],
  ['B-05', (f) => f.endsWith('.swift') && !isTest(f), (l) => {
    if (/\btry!|\bas!/.test(l)) return 'crash operator (try!/as!)';
    if (/\bfatalError\(|\bpreconditionFailure\(/.test(l)) return 'fatalError/preconditionFailure needs a reason';
    if (/\btry\?/.test(l)) return 'try? needs a reason';
    if (/[\w)\]]!(?!=)[\s.,)\]]/.test(l) && !/\bif\s*!|!\w/.test(l)) return 'force unwrap';
    return null;
  }],
  ['B-06', (f) => f.endsWith('.swift') && !f.includes('/Tokens/') && !f.includes('/Typography/') && !isTest(f), (l) =>
    (/Color\(red:|UIColor\(red:|UIColor\(displayP3Red|#colorLiteral|Color\(\.sRGB/.test(l) && 'colour literal outside ResortDesign/Tokens')
    || (/\.font\(\.system\(size:/.test(l) && 'fixed font size outside ResortDesign/Typography')],
  ['B-07', (f) => f.endsWith('.swift') && !isTest(f), (_l, raw) =>
    (/\.accessibilityIdentifier\("/.test(raw) && 'accessibility identifier must come from AccessibilityID')],
  ['B-08', (f) => f.endsWith('.swift') && !f.endsWith('Main/Preferences.swift') && !isTest(f), (l) =>
    (/UserDefaults\.standard/.test(l) && 'UserDefaults only in Preferences') || (/\bURLSession\b/.test(l) && 'no networking')],
  ['B-10', (f) => /\.(swift|mjs|sh)$/.test(f), (_l, raw) => (/\b(TODO|FIXME)\b(?!\(IOS-\d+\))/.test(raw) && 'TODO/FIXME needs (IOS-nnn)')], // guard:allow rule text
];

function scan(files) {
  const problems = [];
  for (const file of files) {
    const r = rel(file);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    if (r.endsWith('.swift') && lines.length > 400 && !lines.some(allowed)) problems.push(`${r}: B-09 file has ${lines.length} lines (> 400)`);
    lines.forEach((raw, i) => {
      if (allowed(raw)) return;
      const l = strip(raw);
      for (const [id, applies, test] of RULES) {
        if (!applies(r)) continue;
        const msg = test(l, raw, r);
        if (msg) problems.push(`${r}:${i + 1}: ${id} ${msg}`);
      }
    });
  }
  return problems;
}

function repoChecks() {
  const problems = [];
  // B-11 entitlements / ALTAppGroups declared only as the App Group.
  const spec = fs.readFileSync(path.join(IOS, 'project.yml'), 'utf8');
  const ents = [...spec.matchAll(/^\s{8}(com\.apple\.[\w.-]+):/gm)].map((m) => m[1]);
  for (const e of ents) if (e !== 'com.apple.security.application-groups') problems.push(`project.yml: B-11 entitlement ${e} needs a paid team`);
  // B-12 no package dependencies besides the local packages.
  for (const pkg of ['Packages/ResortCore/Package.swift', 'Packages/ResortDesign/Package.swift']) {
    const text = fs.readFileSync(path.join(IOS, pkg), 'utf8');
    if (/\.package\(url:/.test(text)) problems.push(`${pkg}: B-12 remote package dependency`);
  }
  // B-13 secrets, B-14 generated data not tracked.
  let tracked = [];
  try { tracked = execSync('git ls-files', { cwd: IOS, encoding: 'utf8' }).split('\n').filter(Boolean); } catch { tracked = []; }
  for (const f of tracked) {
    if (/\.(mobileprovision|p12|cer|pem)$|Signing\.local\.xcconfig$/.test(f)) problems.push(`${f}: B-13 signing material must not be committed`);
    if (/ResortBundle\.json$|WidgetData\.json$|parity\.json$|\.xcodeproj\//.test(f)) problems.push(`${f}: B-14 generated output is committed`);
    const full = path.join(IOS, f);
    if (fs.existsSync(full) && fs.statSync(full).size > 1024 * 1024 && !f.endsWith('.png')) problems.push(`${f}: B-09 file > 1 MB`);
    if (/\.(swift|yml|xcconfig|json|md|mjs|sh)$/.test(f) && fs.existsSync(full)) {
      const text = fs.readFileSync(full, 'utf8');
      if (/-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|DEVELOPMENT_TEAM\s*=\s*[A-Z0-9]{10}\b/.test(text) && !f.endsWith('Signing.example.xcconfig')) problems.push(`${f}: B-13 looks like a secret or team id`);
    }
  }
  return problems;
}

function selfTest() {
  const samples = {
    'Packages/ResortCore/Sources/ResortCore/X.swift': ['import SwiftUI', 'let d = Date()'],
    'App/Sources/Features/Resorts/X.swift': ['import MapKit', 'class A: ObservableObject {}', 'let x = try! f()', 'let y = a!.b', 'let c = Color(red: 1, green: 0, blue: 0)',
      '.accessibilityIdentifier("x")', 'UserDefaults.standard.set(1, forKey: "k")', '// TODO fix', 'let z = try? f()'], // guard:allow negative samples
    'Widgets/Sources/X.swift': ['let b = try BundleLoader.load(data)'],
  };
  const expect = ['B-01', 'B-01', 'B-02', 'B-04', 'B-05', 'B-05', 'B-06', 'B-07', 'B-08', 'B-10', 'B-05', 'B-03'];
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'guard-'));
  const files = [];
  for (const [r, lines] of Object.entries(samples)) {
    const f = path.join(tmp, r);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, lines.join('\n'));
    files.push(f);
  }
  const found = files.flatMap((f) => {
    const r = path.relative(tmp, f);
    return fs.readFileSync(f, 'utf8').split('\n').flatMap((raw) => RULES.filter(([, applies]) => applies(r))
      .map(([id, , test]) => (test(strip(raw), raw, r) ? id : null)).filter(Boolean));
  });
  const missing = expect.filter((id) => {
    const i = found.indexOf(id);
    if (i < 0) return true;
    found.splice(i, 1);
    return false;
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (missing.length) { console.error(`guard self-test: rules did not fire: ${missing.join(', ')}`); process.exit(1); }
  console.log(`guard self-test: ${expect.length} negative samples caught`);
}

if (process.argv.includes('--self-test')) selfTest();
const files = ['App', 'Widgets', 'Packages', 'Tests', 'Tools'].flatMap((d) => walk(path.join(IOS, d)))
  .filter((f) => /\.(swift|mjs|sh)$/.test(f) && !f.includes('/.build/') && !f.includes('.generated.'));
const problems = [...scan(files), ...repoChecks()];
if (problems.length) {
  console.error(`guard: ${problems.length} problem(s)\n${problems.slice(0, 40).map((p) => `  ✗ ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`guard: ok (${files.length} files)`);
