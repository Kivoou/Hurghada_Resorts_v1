import fs from 'node:fs';
import { test, expect } from './fixtures.js';
import { TILE_PATTERN } from './fixtures.js';

// Redesign contracts (spec v4): layout, colour semantics, decision tools,
// URL state, degradation rows, skeleton geometry, themes and accessibility.
const RESORTS = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
const TOTAL = RESORTS.length;

const store = (page) => page.evaluate(() => {
  const s = window.__filterStore.getState();
  return { ids: s.results.map((r) => r.id), facets: s.facets, selectedId: s.selectedId, sortBy: s.sortBy, filters: s.filters };
});

async function boot(page, path = '/') {
  await page.goto(path);
  await page.getByTestId('resort-card').first().waitFor();
}

test.describe('Redesign — layout and map', () => {
  test('map collapses to a strip once the sheet header reaches the top', async ({ page }) => {
    await boot(page);
    await expect(page.getByTestId('map-strip')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await expect(page.getByTestId('map-strip')).toBeVisible();
    const top = await page.locator('main header').evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(top)).toBeLessThan(2); // sticky header pinned
    await page.getByTestId('map-strip').click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  });

  test('colour mode changes marker tones; unknown values stay dashed, never coloured', async ({ page }) => {
    await boot(page);
    const toneOf = () => page.locator('path.resort-marker').evaluateAll((els) => els.map((e) => [...e.classList].find((c) => c.startsWith('t-'))));
    await page.getByTestId('colour-mode').locator('[data-value="price"]').click();
    const tones = await toneOf();
    expect(tones).toHaveLength(TOTAL);
    const unknownPrice = RESORTS.filter((r) => r.price_tier == null).length;
    expect(tones.filter((t) => t === 't-none')).toHaveLength(unknownPrice);

    await page.getByTestId('colour-mode').locator('[data-value="score"]').click();
    const unrated = RESORTS.filter((r) => r.composite_score == null).length;
    expect((await toneOf()).filter((t) => t === 't-none')).toHaveLength(unrated);
    // The choice persists.
    await page.reload();
    await page.getByTestId('resort-card').first().waitFor();
    await expect(page.getByTestId('colour-mode').locator('[data-value="score"]')).toHaveAttribute('aria-checked', 'true');
  });

  test('map legend explains every colour with a text label', async ({ page }) => {
    await boot(page);
    await page.getByRole('button', { name: /legend/i }).click();
    const legend = page.getByTestId('map-legend');
    await expect(legend).toBeVisible();
    const items = await legend.locator('li').allTextContents();
    expect(items.length).toBeGreaterThan(1);
    expect(items.every((t) => t.trim().length > 0)).toBe(true);
  });

  test('coastline fallback draws when tiles fail (D3)', async ({ page }) => {
    await page.unroute(TILE_PATTERN);
    await page.route(TILE_PATTERN, (route) => route.fulfill({ status: 503, body: '' }));
    await boot(page);
    await expect(page.locator('path.coastline').first()).toBeAttached({ timeout: 10_000 });
    await expect(page.locator('path.resort-marker')).toHaveCount(TOTAL);
  });
});

test.describe('Redesign — search, facets and recovery', () => {
  test('facet counts predict the result of tapping that chip', async ({ page }) => {
    await boot(page);
    await page.getByTestId('island-trigger').click();
    const before = await store(page);
    const zone = Object.entries(before.facets.zones).find(([, n]) => n > 0 && n < TOTAL)[0];
    const predicted = before.facets.zones[zone];
    await expect(page.getByTestId(`chip-zones-${zone}`)).toContainText(String(predicted));
    await page.getByTestId(`chip-zones-${zone}`).click();
    await expect(page.getByTestId('show-results')).toContainText(`Show ${predicted}`);
    expect((await store(page)).ids).toHaveLength(predicted);
  });

  test('empty state offers relaxers that each bring results back', async ({ page }) => {
    await boot(page);
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('chip-beachTypes-house_reef').click();
    await page.getByTestId('chip-priceTiers-4').click();
    await page.getByTestId('chip-guestProfiles-kitesurfers').click();
    await page.getByTestId('show-results').click();
    const count = Number(await page.getByTestId('result-count').textContent());
    test.skip(count > 0, 'combination is not empty with this data');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    const relaxer = page.getByTestId('relaxer').first();
    await expect(relaxer).toBeVisible();
    const promised = Number((await relaxer.textContent()).match(/(\d+)/)[1]);
    await relaxer.click();
    await expect(page.getByTestId('result-count')).toHaveText(String(promised));
  });

  test('active filters show as removable pills', async ({ page }) => {
    await boot(page);
    await page.getByTestId('island-trigger').click();
    await page.getByTestId('chip-beachTypes-sandy').click();
    await page.getByTestId('show-results').click();
    const rail = page.getByTestId('active-rail');
    await expect(rail).toContainText('Sandy beach');
    await rail.getByRole('button', { name: /Sandy beach/ }).click();
    await expect(page.getByTestId('result-count')).toHaveText(String(TOTAL));
  });

  test('"/" opens search with the keyboard', async ({ page }) => {
    await boot(page);
    await page.keyboard.press('/');
    await expect(page.getByTestId('dynamic-island')).toHaveAttribute('data-state', 'expanded');
    await expect(page.getByTestId('search-input')).toBeVisible();
  });
});

test.describe('Redesign — decide: shortlist, compare, share state', () => {
  test('shortlist is optimistic, undoable and survives a reload', async ({ page }) => {
    await boot(page);
    const card = page.getByTestId('resort-card').first();
    const id = await card.getAttribute('data-resort-id');
    await card.click();
    await page.getByTestId('detail-shortlist').click();
    await expect(page.getByTestId('detail-shortlist')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.getByTestId('resort-card').first().waitFor();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hr:v1:collections')).shortlist)).toContain(id);

    // Undo from the toast removes it again.
    await page.evaluate((rid) => window.__filterStore.getState().selectResort(rid), id);
    await page.getByTestId('detail-shortlist').click();
    await expect(page.getByTestId('detail-shortlist')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('toast')).toContainText('Removed');
    await page.getByTestId('toast-action').click();
    await expect(page.getByTestId('detail-shortlist')).toHaveAttribute('aria-pressed', 'true');
  });

  test('shortlist filter shows only saved resorts', async ({ page }) => {
    await boot(page);
    const ids = await page.getByTestId('resort-card').evaluateAll((els) => els.slice(0, 2).map((e) => e.dataset.resortId));
    for (const id of ids) {
      await page.locator(`[data-resort-id="${id}"]`).locator('xpath=..').getByTestId('row-shortlist').focus();
      await page.keyboard.press('Enter');
    }
    await page.getByTestId('shortlist-toggle').click();
    await expect(page.getByTestId('result-count')).toHaveText('2');
    expect((await store(page)).ids.sort()).toEqual([...ids].sort());
  });

  test('compare holds at most 3 and marks differing rows', async ({ page }) => {
    await boot(page);
    const ids = RESORTS.slice(0, 4).map((r) => r.id);
    for (const id of ids) {
      await page.evaluate((rid) => window.__filterStore.getState().selectResort(rid), id);
      await page.getByTestId('detail-compare').click();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('resort-detail')).toHaveCount(0);
    }
    const inCompare = await page.evaluate(() => JSON.parse(localStorage.getItem('hr:v1:collections')).compare.length);
    expect(inCompare).toBe(3);
    await expect(page.getByTestId('toast').last()).toContainText('Compare holds 3');
    await page.getByTestId('compare-open').click();
    const sheet = page.getByTestId('compare-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('thead th, thead td')).toHaveCount(4);
    expect(await sheet.locator('tr[data-differs]').count()).toBeGreaterThan(0);
    await page.getByTestId('compare-close').click();
    await expect(sheet).toHaveCount(0);
  });

  test('URL restores filters, sort and the open resort; Back closes the detail', async ({ page }) => {
    const target = RESORTS.find((r) => r.decision_tags.beach_type === 'sandy');
    await boot(page, `/?beachTypes=sandy&sort=airport&id=${target.id}`);
    await expect(page.getByTestId('resort-detail')).toBeVisible();
    const s = await store(page);
    expect(s.filters.beachTypes).toEqual(['sandy']);
    expect(s.sortBy).toBe('airport');
    expect(s.selectedId).toBe(target.id);

    // Open → Back closes (history entry per sheet).
    await page.getByTestId('detail-close').click();
    await expect(page.getByTestId('resort-detail')).toHaveCount(0);
    await page.getByTestId('resort-card').nth(1).click();
    await expect(page.getByTestId('resort-detail')).toBeVisible();
    expect(page.url()).toContain('id=');
    await page.goBack();
    await expect(page.getByTestId('resort-detail')).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('beachTypes')).toBe('sandy');
  });

  test('invalid URL values are dropped, never trusted', async ({ page }) => {
    await boot(page, '/?beachTypes=lava,sandy&sort=evil&id=nope');
    const s = await store(page);
    expect(s.filters.beachTypes).toEqual(['sandy']);
    expect(s.sortBy).toBe('match');
    expect(s.selectedId).toBeNull();
  });
});

test.describe('Redesign — degradation, skeleton, themes', () => {
  test('D1: data file unavailable shows a recoverable screen', async ({ page }) => {
    let fail = true;
    await page.route(/resorts_master.*\.json/, (route) => (fail && route.request().resourceType() === 'fetch' ? route.abort() : route.continue()));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByTestId('unavailable')).toBeVisible();
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('resort-card').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('boot skeleton rows match real row geometry (Δ ≤ 2 px)', async ({ page }) => {
    let release;
    const gate = new Promise((r) => { release = r; });
    await page.route(/resorts_master.*\.json/, async (route) => { if (route.request().resourceType() === 'fetch') await gate; await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    await page.locator('.skeleton-row').first().waitFor();
    const sk = await page.locator('.skeleton-row').first().boundingBox();
    const skTop = await page.locator('.skeleton-row').first().evaluate((el) => el.getBoundingClientRect().top);
    release();
    await page.getByTestId('resort-card').first().waitFor();
    // The shortest real row (no tag line wrap) is the geometry the skeleton reserves.
    const rows = await page.getByTestId('resort-card').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(Math.abs(Math.min(...rows) - sk.height)).toBeLessThanOrEqual(2);
    // …and the first row appears where the skeleton reserved it (no layout shift).
    const firstTop = await page.getByTestId('resort-card').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(firstTop - skTop)).toBeLessThanOrEqual(2);
  });

  test('theme switch applies Sand and persists; System follows the OS', async ({ page }) => {
    await boot(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dusk');
    await page.getByTestId('about-open').click();
    await page.getByTestId('theme-switch').locator('[data-value="sand"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sand');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.reload();
    await page.getByTestId('resort-card').first().waitFor();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sand');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(bg);

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.getByTestId('about-open').click();
    await page.getByTestId('theme-switch').locator('[data-value="system"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-scheme', 'dark');
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-scheme', 'light');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(bg); // same as Sand
    expect(darkBg).not.toBe(bg);
  });

  test('table view stacks on a narrow screen and shows a semantic table when wide', async ({ page }) => {
    await boot(page);
    await page.getByTestId('view-toggle').locator('[data-value="table"]').click();
    await expect(page.getByTestId('resort-table-wrap')).toHaveAttribute('data-mode', 'stacked');
    await expect(page.getByTestId('resort-card').first()).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId('resort-table-wrap')).toHaveAttribute('data-mode', 'table');
    const table = page.getByTestId('resort-table');
    await expect(table.locator('caption')).toContainText(`${TOTAL} resorts`);
    expect(await table.locator('thead th').count()).toBeGreaterThanOrEqual(4);
  });
});

test.describe('Redesign — accessibility audits', () => {
  test('reduced motion: no infinite animations run', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boot(page);
    await page.getByTestId('resort-card').first().click();
    await page.getByTestId('resort-detail').waitFor();
    const running = await page.evaluate(() => document.getAnimations()
      .filter((a) => a.effect?.getTiming?.().iterations === Infinity && a.playState === 'running').length);
    expect(running).toBe(0);
  });

  test('WCAG 2.5.8: visible controls are at least 24×24 px', async ({ page }) => {
    await boot(page);
    const small = await page.evaluate(() => [...document.querySelectorAll('button, a[href], select, input, [role="radio"]')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('.leaflet-control-attribution')) return false;
        if (el.classList.contains('sr-only') || el.closest('.sr-only')) return false;
        if (r.bottom < 0 || r.top > innerHeight) return false;
        return r.width < 24 || r.height < 24;
      })
      .map((el) => `${el.tagName} ${el.getAttribute('data-testid') ?? el.textContent.trim().slice(0, 20)} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`));
    expect(small).toEqual([]);
  });

  test('WCAG 2.4.11: a focused row is never hidden under the sticky header or dock', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await expect(page.getByTestId('map-strip')).toBeVisible();
    for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
    const res = await page.evaluate(() => {
      const el = document.activeElement;
      const r = el.getBoundingClientRect();
      const header = document.querySelector('main header').getBoundingClientRect();
      const dock = document.querySelector('[data-testid="dynamic-island"]').getBoundingClientRect();
      const visibleH = Math.min(r.bottom, dock.top) - Math.max(r.top, header.bottom);
      return { tag: el.tagName, visibleH, h: r.height, inDock: el.closest('[data-testid="dynamic-island"]') != null, inHeader: el.closest('header') != null };
    });
    if (!res.inDock && !res.inHeader) expect(res.visibleH).toBeGreaterThan(0);
  });

  test('every colour-coded row carries a text equivalent', async ({ page }) => {
    await boot(page);
    const missing = await page.getByTestId('resort-card').evaluateAll((els) => els
      .filter((el) => !el.querySelector('[role="img"][aria-label]'))
      .map((el) => el.dataset.resortId));
    expect(missing).toEqual([]);
  });
});
