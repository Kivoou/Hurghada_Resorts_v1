import { test as base, expect } from '@playwright/test';

// Leaflet raster tile hosts. Intercepted so tests never touch the network.
export const TILE_PATTERN = /(tile\.openstreetmap\.org|basemaps\.cartocdn\.com|tile\.opentopomap\.org|arcgisonline\.com)/;

// 1x1 transparent PNG. Fulfilling (vs. route.abort()) avoids Chromium logging
// "Failed to load resource: net::ERR_FAILED" console errors for every tile.
const BLANK_TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

/** Intercept every map tile request and answer it locally. */
export async function blockMapTiles(page) {
  await page.route(TILE_PATTERN, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }),
  );
}

/** `page` fixture with tiles intercepted automatically. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await blockMapTiles(page);
    await provide(page);
  },
});

export { expect };
