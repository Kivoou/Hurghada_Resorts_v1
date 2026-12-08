#!/usr/bin/env node
/**
 * Architecture guard (spec v4 §9, ADR-0001). Replaces npm-workspace isolation
 * with explicit checks that run in CI:
 *   1. Import boundaries: domain is pure; ui never reaches into features.
 *   2. No raw colour literals in components (colours come from tokens).
 *   3. No deprecated/removed APIs or zoom-blocking viewport.
 *   4. Generated tokens.css is current and passes contrast (scripts/tokens.mjs --check).
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(SRC).filter((f) => /\.(m?js|jsx)$/.test(f) && !/\.test\.mjs$/.test(f));
const importsOf = (code) => [...code.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1] ?? m[2]);

/** [layer, forbidden import pattern, why] */
const BOUNDARIES = [
  ['src/domain/', /^(react|react-dom|zustand|framer-motion|leaflet|react-leaflet|lucide-react)(\/|$)|\/(store|features|ui|adapters|design)\//, 'domain must stay pure (Node-testable, no UI or state libraries)'],
  ['src/ui/', /\/features\//, 'ui primitives must not depend on features'],
  ['src/adapters/', /\/features\//, 'adapters must not depend on features'],
  ['src/store/', /\/features\//, 'stores must not depend on features'],
  ['src/design/', /^(react|zustand)|\/(store|features|ui)\//, 'design tokens are data only'],
];
// Files allowed to hold literal colours: token sources and the pre-React status-bar colour.
const COLOUR_ALLOW = new Set(['src/design/tokens.js', 'src/features/shell/useTheme.js']);
const RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b(?![\w-])|\brgba?\(|\bhsla?\(/;
const DEPRECATED = [
  [/from ['"]react-window['"]/, 'react-window was replaced by @tanstack/react-virtual (ADR-0004)'],
  [/src\/components\//, 'src/components was removed; use src/features or src/ui'],
  [/document\.write\(/, 'document.write is forbidden'],
  [/findDOMNode|UNSAFE_/, 'deprecated React API'],
  [/basemaps\.cartocdn\.com/, 'CARTO keyless tiles are watermarked; use OSM tiles (ADR-0005)'],
];

const problems = [];
for (const file of files) {
  const rel = relative(ROOT, file).replaceAll('\\', '/');
  const code = readFileSync(file, 'utf8');
  for (const [layer, pattern, why] of BOUNDARIES) {
    if (!rel.startsWith(layer)) continue;
    for (const spec of importsOf(code)) if (pattern.test(spec)) problems.push(`${rel}: imports "${spec}" — ${why}`);
  }
  if (!COLOUR_ALLOW.has(rel) && /\.(jsx|js)$/.test(rel) && (rel.startsWith('src/features/') || rel.startsWith('src/ui/') || rel === 'src/App.jsx')) {
    code.split('\n').forEach((line, i) => {
      if (RAW_COLOUR.test(line.replace(/\/\/.*$/, ''))) problems.push(`${rel}:${i + 1}: raw colour literal — use a token class`);
    });
  }
  for (const [pattern, why] of DEPRECATED) if (pattern.test(code)) problems.push(`${rel}: ${why}`);
}

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
if (/user-scalable\s*=\s*(0|no)|maximum-scale\s*=\s*1(\.0)?\b/.test(html)) problems.push('index.html: viewport blocks zoom (WCAG 1.4.4)');

try {
  execFileSync(process.execPath, [join(ROOT, 'scripts/tokens.mjs'), '--check'], { stdio: 'pipe' });
} catch (err) {
  problems.push(`tokens: ${String(err.stdout || err.stderr || err.message).trim()}`);
}

if (problems.length) {
  console.error(`guard: ${problems.length} problem(s)\n${problems.map((p) => `  ✗ ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`guard: ok (${files.length} files, boundaries, colours, deprecated APIs, tokens)`);
