#!/usr/bin/env node
/**
 * One entry point for every generated iOS input (ios/docs/PLAN.md §6.1). Run before XcodeGen and before any build.
 *   bundle   ios/App/Resources/Data/ResortBundle.json        (git-ignored)
 *   widget   ios/Widgets/Resources/WidgetData.json            (git-ignored)
 *   fixtures ios/Packages/ResortCore/Tests/…/parity.json     (git-ignored; needs node_modules for fuse.js)
 *   palette  ios/Packages/ResortDesign/…/Palette.generated.swift (committed; --check fails on drift)
 * Usage: node ios/Tools/generate.mjs [--check] [--no-fixtures]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBundle, widgetData } from './bundle/build_bundle.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = new Set(process.argv.slice(2));
const out = (rel, text) => {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
};
const lines = [];

const bundle = buildBundle();
const bundleText = `${JSON.stringify(bundle)}\n`;
if (args.has('--check') && `${JSON.stringify(buildBundle())}\n` !== bundleText) throw new Error('bundle is not deterministic (Q-D3)');
lines.push(`bundle   ${bundle.dataVersion} · ${bundle.counts.resorts} resorts · ${(bundleText.length / 1024).toFixed(0)} kB · ${out('ios/App/Resources/Data/ResortBundle.json', bundleText)}`);
lines.push(`widget   ${out('ios/Widgets/Resources/WidgetData.json', `${JSON.stringify(widgetData(bundle))}\n`)}`);

if (!args.has('--no-fixtures')) {
  const { buildFixtures } = await import('./bundle/fixtures.mjs');
  const fixtures = buildFixtures();
  lines.push(`fixtures ${fixtures.queries.length} queries · ${fixtures.derive.length} states · ${out('ios/Packages/ResortCore/Tests/ResortCoreTests/Fixtures/parity.json', `${JSON.stringify(fixtures)}\n`)}`);
}

const paletteRel = 'ios/Packages/ResortDesign/Sources/ResortDesign/Tokens/Palette.generated.swift';
if (fs.existsSync(path.join(ROOT, 'ios/Tools/design/gen_palette.mjs'))) {
  const { buildPalette } = await import('./design/gen_palette.mjs');
  const text = buildPalette();
  const file = path.join(ROOT, paletteRel);
  if (args.has('--check')) {
    const committed = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (committed !== text) throw new Error(`${paletteRel} is stale: run node ios/Tools/generate.mjs and commit it (Q-D3)`);
    lines.push('palette  up to date');
  } else {
    lines.push(`palette  ${out(paletteRel, text)}`);
  }
}
console.log(lines.join('\n'));
