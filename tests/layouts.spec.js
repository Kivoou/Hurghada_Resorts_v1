import fs from 'node:fs';
import { test, expect } from './fixtures.js';

// 2 + 5 row layouts and 2 + 5 detail layouts (K2 + tabs are the defaults): picker, geometry, accessibility,
// provenance and "unknown is never invented" for every one of them.
const RESORTS = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
const CARDS = ['k2', 'classic', 'scoreboard', 'ledger', 'verdict', 'facts', 'place'];
const DETAILS = ['tabs', 'classic', 'dashboard', 'spec', 'reviews', 'context', 'checklist'];
const RATED = RESORTS.find((r) => r.hc_rating != null && r.research?.upsides?.length);
const UNRATED = RESORTS.find((r) => r.composite_score == null);
const NO_ROOMS = RESORTS.find((r) => r.research && !r.research.facts.rooms);

async function bootWith(page, prefs) {
  // Seed once per tab: init scripts also run on reload, which must keep the user's later choice.
  await page.addInitScript((p) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('hr:v1:prefs', JSON.stringify(p));
  }, prefs);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('resort-card').first().waitFor();
  return errors;
}

const unnamedControls = (page) => page.evaluate(() => [...document.querySelectorAll('button, a[href], input, select')]
  .filter((el) => el.getClientRects().length)
  .filter((el) => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label')?.textContent.trim() || el.getAttribute('title')))
  .map((el) => el.outerHTML.slice(0, 90)));

const noHorizontalScroll = async (page) => {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBe(iw);
};

test('layout picker switches rows and details live and remembers the choice', async ({ page }) => {
  await bootWith(page, {});
  await expect(page.getByTestId('resort-card').first()).toHaveAttribute('data-variant', 'k2');
  await page.getByTestId('about-open').click();
  await expect(page.getByTestId('card-variant').getByRole('radio')).toHaveCount(7);
  await expect(page.getByTestId('detail-variant').getByRole('radio')).toHaveCount(7);
  await page.getByTestId('card-variant').locator('[data-value="ledger"]').click();
  await page.getByTestId('detail-variant').locator('[data-value="checklist"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-card', 'ledger');
  await page.getByTestId('about-close').click();
  await expect(page.getByTestId('resort-card').first()).toHaveAttribute('data-variant', 'ledger');

  await page.reload();
  await page.getByTestId('resort-card').first().waitFor();
  await expect(page.getByTestId('resort-card').first()).toHaveAttribute('data-variant', 'ledger');
  await page.getByTestId('resort-card').first().click();
  await expect(page.getByTestId('detail-body')).toHaveAttribute('data-variant', 'checklist');
});

test('picker is keyboard operable (arrow keys move the selection)', async ({ page }) => {
  await bootWith(page, {});
  await page.getByTestId('about-open').click();
  await page.getByTestId('card-variant').locator('[aria-checked="true"]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('card-variant').locator('[data-value="classic"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('card-variant').locator('[data-value="classic"]')).toBeFocused();
});

for (const card of CARDS) {
  test(`row layout "${card}": fixed geometry, text twin for colour, named controls, no overflow`, async ({ page }) => {
    const errors = await bootWith(page, { card });
    const rows = page.getByTestId('resort-card');
    await expect(rows.first()).toHaveAttribute('data-variant', card);
    const geo = await page.evaluate(() => {
      const rowH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--row-h')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
      const cards = [...document.querySelectorAll('[data-testid="resort-card"]')];
      const spill = cards.filter((c) => {
        const box = c.getBoundingClientRect();
        return [...c.querySelectorAll('*')].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > box.right + 1 || r.bottom > box.bottom + 1); });
      }).length;
      return { rowH, heights: cards.map((c) => c.getBoundingClientRect().height), spill };
    });
    // K2 rows are content-sized and measured by the virtualiser; all others have one fixed height.
    if (card === 'k2') for (const h of geo.heights) expect(h).toBeGreaterThan(200);
    else for (const h of geo.heights) expect(Math.abs(h - geo.rowH)).toBeLessThanOrEqual(1);
    expect(geo.spill).toBe(0);
    const missingTwin = await rows.evaluateAll((els) => els.filter((el) => !el.querySelector('[role="img"][aria-label]')).length);
    expect(missingTwin).toBe(0);
    expect(await unnamedControls(page)).toEqual([]);
    await noHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}

test('boot skeleton reserves the chosen layout\'s row height (no layout shift)', async ({ page }) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.addInitScript(() => localStorage.setItem('hr:v1:prefs', JSON.stringify({ card: 'ledger' })));
  await page.route(/resorts_master.*\.json/, async (route) => { if (route.request().resourceType() === 'fetch') await gate; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.locator('.skeleton-row').first().waitFor(); // dev injects CSS from JS: wait until laid out
  const sk = await page.locator('.skeleton-row').first().boundingBox();
  release();
  await page.getByTestId('resort-card').first().waitFor();
  const row = await page.getByTestId('resort-card').first().boundingBox();
  expect(Math.abs(row.height - sk.height)).toBeLessThanOrEqual(1);
});

for (const detail of DETAILS) {
  test(`detail layout "${detail}": ratings, provenance, named controls, no overflow`, async ({ page }) => {
    const errors = await bootWith(page, { detail });
    await page.evaluate((id) => window.__filterStore.getState().selectResort(id), RATED.id);
    const sheet = page.getByTestId('resort-detail');
    await expect(sheet).toBeVisible();
    if (detail !== 'classic') await expect(sheet.getByTestId('detail-body')).toHaveAttribute('data-variant', detail);
    // The latest HolidayCheck rating is shown in every layout.
    await expect(sheet).toContainText(RATED.hc_rating.toFixed(1));
    // Provenance is never optional.
    await expect(sheet.getByTestId('sources')).toBeVisible();
    await expect(sheet.locator(`a[href="https://www.openstreetmap.org/${RATED.osm_ref}"]`)).toHaveCount(1);
    // Top guest comment appears (classic shows all; others at least the strongest one).
    const top = [...RATED.research.upsides].sort((a, b) => b.n - a.n)[0].t;
    if (detail === 'tabs') await sheet.getByTestId('tab-guests').click(); // tabs: guest comments live on their own tab
    await expect(sheet).toContainText(top);
    expect(await unnamedControls(page)).toEqual([]);
    const overflow = await sheet.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await noHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test(`detail layout "${detail}": unrated stays unrated, unknown stays unknown`, async ({ page }) => {
    test.skip(!UNRATED, 'every resort is rated');
    await bootWith(page, { detail });
    await page.evaluate((id) => window.__filterStore.getState().selectResort(id), UNRATED.id);
    const sheet = page.getByTestId('resort-detail');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-unrated]').first()).toBeVisible();
    if (detail !== 'classic') await expect(sheet.getByTestId('detail-body')).toContainText(/not yet rated|not ranked|not available yet|unknown/i);
  });
}

test('spec sheet groups missing facts under "Unknown" instead of inventing them', async ({ page }) => {
  test.skip(!NO_ROOMS, 'every researched resort has a room count');
  await bootWith(page, { detail: 'spec' });
  await page.evaluate((id) => window.__filterStore.getState().selectResort(id), NO_ROOMS.id);
  const stay = page.getByTestId('detail-body').getByRole('region', { name: 'Stay' });
  await expect(stay).toContainText(/Unknown.*Rooms/);
});

test('checklist counts add up and every row has a status', async ({ page }) => {
  await bootWith(page, { detail: 'checklist' });
  await page.evaluate((id) => window.__filterStore.getState().selectResort(id), RATED.id);
  const body = page.getByTestId('detail-body');
  const summary = await body.getByTestId('checklist-summary').textContent();
  const total = [...summary.matchAll(/(\d+)/g)].reduce((n, m) => n + Number(m[1]), 0);
  expect(total).toBe(10);
  await expect(body.locator('ul').first().locator('li')).toHaveCount(10);
});
