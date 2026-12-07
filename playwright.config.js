// @ts-check
import { defineConfig, devices } from '@playwright/test';

// Leaflet raster tile hosts — aborted so tests are deterministic & offline-safe.
const TILE_PATTERN = /(tile\.openstreetmap\.org|basemaps\.cartocdn\.com|tile\.opentopomap\.org|arcgisonline\.com)/;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
  },
  projects: [
    {
      // Playwright has no iPhone 17 Pro Max descriptor; 13 Pro Max is the closest
      // shipped profile (428x926 CSS px, DPR 3, touch, mobile UA).
      name: 'iphone',
      use: { ...devices['iPhone 13 Pro Max'], browserName: 'chromium' },
    },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    port: 5173,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

/**
 * Shared fixture hook: call in each spec's beforeEach to abort tile traffic.
 * @param {import('@playwright/test').Page} page
 */
export async function blockMapTiles(page) {
  await page.route(TILE_PATTERN, (route) => route.abort());
}
