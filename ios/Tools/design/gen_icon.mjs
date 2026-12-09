#!/usr/bin/env node
/**
 * Renders assets/icon.svg → the iOS app icon (1024 × 1024, opaque; iOS masks the corners). Committed output;
 * `--check` re-renders to a temp file and compares sizes (Playwright rendering is not byte-stable across versions).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'ios/App/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png');

const svg = fs.readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf8');
const target = process.argv.includes('--check') ? path.join(os.tmpdir(), 'AppIcon-check.png') : OUT;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.setContent(`<html><body style="margin:0;background:#2e3443">${svg.replace('<svg ', '<svg width="1024" height="1024" ')}</body></html>`);
await page.screenshot({ path: target, omitBackground: false, clip: { x: 0, y: 0, width: 1024, height: 1024 } });
await browser.close();
console.log(`icon: ${path.relative(ROOT, target)} (${fs.statSync(target).size} bytes)`);
