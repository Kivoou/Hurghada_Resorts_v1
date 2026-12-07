#!/usr/bin/env node
/**
 * Render assets/icon.svg → PNG app icons in public/ using the Playwright
 * Chromium already used for tests (no image-library dependency).
 * The artwork is full-bleed with its subject inside the central 80 % circle,
 * so the same render is valid as a "maskable" icon.
 *
 * Usage: node workflows/generate_icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf8');
const OUTPUTS = [
  { file: 'pwa-192x192.png', size: 192 },
  { file: 'pwa-512x512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 }, // iOS: opaque, no rounding (iOS masks it)
];

const browser = await chromium.launch();
try {
  for (const { file, size } of OUTPUTS) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: path.join(ROOT, 'public', file), omitBackground: false });
    await page.close();
    console.log(`✓ public/${file} (${size}×${size})`);
  }
} finally {
  await browser.close();
}
