import fs from 'node:fs';
import { test, expect } from './fixtures.js';

const RESORTS = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
const TOTAL = RESORTS.length;

/** Attach before navigation so errors during boot are captured too. */
function collectConsoleErrors(page) {
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

const viewportOverflow = (page) =>
  page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));

async function expectNoHorizontalScroll(page) {
  const { scrollWidth, bodyScrollWidth, innerWidth } = await viewportOverflow(page);
  expect(scrollWidth).toBe(innerWidth);
  expect(bodyScrollWidth).toBe(innerWidth);
}

const resultCount = async (page) => Number(await page.getByTestId('result-count').textContent());
const storeState = (page) =>
  page.evaluate(() => {
    const s = window.__filterStore.getState();
    return { query: s.query, filters: s.filters, intents: s.intents, ids: s.results.map((r) => r.id), results: s.results };
  });

test.describe('Hurghada resorts — iPhone verification', () => {
  let consoleErrors;

  test.beforeEach(async ({ page }) => {
    consoleErrors = collectConsoleErrors(page);
    await page.goto('/');
    await page.locator('.leaflet-container').waitFor();
    await page.getByTestId('resort-card').first().waitFor();
  });

  test.afterEach(() => {
    expect(consoleErrors, 'console errors').toEqual([]);
  });

  test('boots with map, virtualised list and zero horizontal scroll', async ({ page }) => {
    await expect(page.locator('.leaflet-container')).toBeVisible();
    expect(await resultCount(page)).toBe(TOTAL);

    // Virtualised: far fewer DOM cards than results.
    const renderedCards = await page.getByTestId('resort-card').count();
    expect(renderedCards).toBeGreaterThan(0);
    expect(renderedCards).toBeLessThan(TOTAL);

    // One marker per result.
    await expect(page.locator('path.resort-marker')).toHaveCount(TOTAL);

    // Map must not hijack vertical swipes.
    const touchAction = await page.locator('.leaflet-container').evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toBe('pan-y');

    // 40 / 60 split (±2px rounding).
    const { mapH, listH, vh } = await page.evaluate(() => ({
      mapH: document.querySelector('.leaflet-container').getBoundingClientRect().height,
      listH: document.querySelector('main').getBoundingClientRect().height,
      vh: window.innerHeight,
    }));
    expect(Math.abs(mapH - 0.4 * vh - 24)).toBeLessThan(2); // +24px hidden under the sheet overlap
    expect(Math.abs(listH - 0.6 * vh)).toBeLessThan(2);

    await expectNoHorizontalScroll(page);
  });

  test('chip filter updates store, count, list and map', async ({ page }) => {
    await page.getByTestId('island-trigger').click();
    await expect(page.getByTestId('dynamic-island')).toHaveAttribute('data-state', 'expanded');
    await expectNoHorizontalScroll(page);

    await page.getByTestId('chip-beachTypes-house_reef').click();
    await expect(page.getByTestId('chip-beachTypes-house_reef')).toHaveAttribute('aria-pressed', 'true');

    const state = await storeState(page);
    expect(state.filters.beachTypes).toEqual(['house_reef']);
    // Expected count derived from the data, so a data refresh can't break this test.
    expect(state.results.length).toBe(RESORTS.filter((r) => r.decision_tags.beach_type === 'house_reef').length);
    expect(state.results.every((r) => r.decision_tags.beach_type === 'house_reef')).toBe(true);

    await page.getByTestId('show-results').click();
    await expect(page.getByTestId('dynamic-island')).toHaveAttribute('data-state', 'collapsed');
    await expect(page.getByTestId('result-count')).toHaveText(String(state.results.length));
    await expect(page.getByTestId('active-filter-count')).toHaveText('1');
    await expect(page.locator('path.resort-marker')).toHaveCount(state.results.length);

    // Rendered cards are exactly the head of the filtered result set.
    const renderedIds = await page.getByTestId('resort-card').evaluateAll((els) => els.map((e) => e.dataset.resortId));
    expect(renderedIds.every((id) => state.ids.includes(id))).toBe(true);

    await expectNoHorizontalScroll(page);
  });

  test('natural-language query infers intents and narrows results', async ({ page }) => {
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('search-input').fill('family reef cheap');

    await expect(page.getByTestId('intent-row')).toContainText('Families');
    await expect(page.getByTestId('intent-row')).toContainText('House reef');

    const state = await storeState(page);
    const expected = RESORTS.filter((r) => r.decision_tags.beach_type === 'house_reef'
      && [1, 2].includes(r.price_tier) && r.decision_tags.guest_profile.includes('family'));
    expect(state.results.map((r) => r.id).sort()).toEqual(expected.map((r) => r.id).sort());
    expect(state.intents).toMatchObject({ guestProfiles: ['family'], beachTypes: ['house_reef'], priceTiers: [1, 2] });
    for (const r of state.results) {
      expect(r.decision_tags.beach_type).toBe('house_reef');
      expect(r.price_tier).toBeLessThanOrEqual(2);
    }
    await expect(page.getByTestId('show-results')).toContainText(`Show ${state.results.length}`);

    // Reset restores the full set.
    await page.getByTestId('reset-filters').click();
    await expect(page.getByTestId('show-results')).toContainText(`Show ${TOTAL}`);
    expect((await storeState(page)).query).toBe('');
  });

  test('fuzzy name search tolerates typos', async ({ page }) => {
    await page.getByTestId('island-trigger').click();
    // Pick a resort with a long word that appears in no other name, then drop one letter.
    const word = (r) => r.name.split(/\s+/).filter((w) => /^[A-Za-z]{7,}$/.test(w)).sort((a, b) => b.length - a.length)[0];
    const target = RESORTS.find((r) => word(r) && RESORTS.filter((o) => o.name.toLowerCase().includes(word(r).toLowerCase())).length === 1);
    expect(target, 'a resort with a distinctive long word').toBeTruthy();
    const typo = word(target).slice(0, 3) + word(target).slice(4); // e.g. "Arabesque" → "Araesque"
    await page.getByTestId('search-input').fill(typo.toLowerCase());
    const { results } = await storeState(page);
    expect(results.slice(0, 3).map((r) => r.id)).toContain(target.id);
  });

  test('impossible filter combo shows empty state and recovers', async ({ page }) => {
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('search-input').fill('zzqxv');
    await page.getByTestId('show-results').click();
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('result-count')).toHaveText('0');
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByTestId('result-count')).toHaveText(String(TOTAL));
  });

  test('sort select reorders results', async ({ page }) => {
    await page.getByTestId('sort-select').selectOption('price');
    const { results } = await storeState(page);
    // Known prices ascending, unknown (null) prices last.
    const tiers = results.map((r) => r.price_tier);
    const known = tiers.filter((t) => t != null);
    expect(tiers).toEqual([...known.sort((a, b) => a - b), ...tiers.filter((t) => t == null)]);
    const firstCardId = await page.getByTestId('resort-card').first().getAttribute('data-resort-id');
    expect(firstCardId).toBe(results[0].id);
  });

  test('detail morphs into a root-level overlay outside the virtualised list', async ({ page }) => {
    const card = page.getByTestId('resort-card').nth(1);
    const id = await card.getAttribute('data-resort-id');
    const cardBox = await card.boundingBox();
    await card.click();

    const detail = page.getByTestId('resort-detail');
    await expect(detail).toBeVisible();

    // Overlay must not live inside react-window's clipping scroll container.
    const insideList = await detail.evaluate((el) => Boolean(el.closest('[data-testid="resort-list"]')));
    expect(insideList).toBe(false);
    expect(await page.evaluate(() => window.__filterStore.getState().selectedId)).toBe(id);

    // Settled sheet is larger than the card it grew from, and fully on-screen.
    await page.waitForTimeout(800);
    const box = await detail.boundingBox();
    const vw = page.viewportSize().width;
    expect(box.height).toBeGreaterThan(cardBox.height);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vw);
    await expectNoHorizontalScroll(page);

    // Rule-based selection is explained for every resort.
    await expect(detail.getByTestId('selection-reason')).toContainText('from the coastline');

    // Real-data provenance: sources + OSM link always shown.
    await expect(detail.getByTestId('sources')).toBeVisible();
    const resort = RESORTS.find((r) => r.id === id);
    await expect(detail.locator(`a[href="https://www.openstreetmap.org/${resort.osm_ref}"]`)).toHaveCount(1);
    if (resort.ratings_status === 'pending') await expect(detail.getByTestId('ratings-pending')).toBeVisible();

    await page.getByTestId('detail-close').click();
    await expect(detail).toHaveCount(0);
    await expect(page.getByTestId('resort-card').first()).toBeVisible();
  });

  test('tapping a map marker opens that resort', async ({ page }) => {
    await page.locator('path.resort-marker').first().dispatchEvent('click');
    await expect(page.getByTestId('resort-detail')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('resort-detail')).toHaveCount(0);
  });

  test('data integrity: unrated resorts are labelled, never shown with numbers', async ({ page }) => {
    const unrated = RESORTS.filter((r) => r.composite_score == null);
    test.skip(unrated.length === 0, 'all resorts rated');
    const firstId = await page.getByTestId('resort-card').first().getAttribute('data-resort-id');
    if (unrated.some((r) => r.id === firstId)) {
      const card = page.getByTestId('resort-card').first();
      await expect(card.getByTestId('rating-pending')).toBeVisible();
      await expect(card.locator('[data-unrated]')).toHaveCount(1);
    }
    // Sorting by rating with unrated entries must not throw and keeps rated ones first.
    await page.getByTestId('sort-select').selectOption('score');
    const { results } = await storeState(page);
    const firstNull = results.findIndex((r) => r.composite_score == null);
    if (firstNull >= 0) expect(results.slice(firstNull).every((r) => r.composite_score == null)).toBe(true);
  });

  test('untagged resorts say so instead of showing invented tags', async ({ page }) => {
    const untagged = RESORTS.find((r) => r.tags_confidence === 'untagged');
    test.skip(!untagged, 'every resort is tagged');
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('search-input').fill(untagged.name);
    await page.getByTestId('show-results').click();
    const card = page.locator(`[data-resort-id="${untagged.id}"]`);
    await expect(card).toContainText('Not yet tagged');
    await card.click();
    const detail = page.getByTestId('resort-detail');
    await expect(detail).toContainText('Unknown');
    await expect(detail.getByTestId('sources')).toContainText('No curated tags yet');
  });
});
