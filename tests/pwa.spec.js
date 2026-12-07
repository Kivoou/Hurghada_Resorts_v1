import fs from 'node:fs';
import { test, expect } from '@playwright/test';

// Runs against the production preview (project "iphone-pwa"): the service worker
// is not registered on the dev server.
const RESORTS = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
const TOTAL = RESORTS.length;

test.describe('PWA — installable & offline', () => {
  test('manifest is installable and all icons resolve', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();

    const manifestUrl = new URL(href, page.url()).href;
    const manifest = await (await request.get(manifestUrl)).json();
    const appPath = new URL(page.url()).pathname;
    expect(manifest).toMatchObject({ name: 'Hurghada Resorts', short_name: 'Hurghada', display: 'standalone', start_url: appPath, scope: appPath });
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);

    const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    const iconUrls = [...manifest.icons.map((i) => new URL(i.src, manifestUrl).href), new URL(appleIcon, page.url()).href];
    for (const url of iconUrls) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
    }
    // iOS standalone hints.
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  });

  test('production build styles every map marker (class applied at creation)', async ({ page }) => {
    await page.route(/tile\.openstreetmap\.org/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
    await page.goto('./');
    await page.getByTestId('resort-card').first().waitFor();
    // Dev runs under StrictMode, which masked a missing class in production builds.
    await expect(page.locator('path.resort-marker')).toHaveCount(TOTAL);
    const strokeWidth = await page.locator('path.resort-marker').first().evaluate((el) => getComputedStyle(el).strokeWidth);
    expect(strokeWidth).toBe('2px'); // ours, not Leaflet's default 3px blue
  });

  test('works offline after first visit: list, search and detail', async ({ page, context }) => {
    await page.goto('./');
    // Wait until the service worker controls the page (precache complete).
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      }
    });

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByTestId('resort-card').first()).toBeVisible();
    await expect(page.getByTestId('result-count')).toHaveText(String(TOTAL));
    await expect(page.getByTestId('offline-badge')).toBeVisible();

    // Search + filters run fully client-side.
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('search-input').fill('makadi reef');
    await page.getByTestId('show-results').click();
    const filtered = Number(await page.getByTestId('result-count').textContent());
    expect(filtered).toBeGreaterThan(0);
    expect(filtered).toBeLessThan(TOTAL);

    // Detail sheet opens offline too.
    await page.getByTestId('resort-card').first().click();
    await expect(page.getByTestId('resort-detail')).toBeVisible();

    // Back online → badge disappears.
    await context.setOffline(false);
    await expect(page.getByTestId('offline-badge')).toHaveCount(0);
  });
});
