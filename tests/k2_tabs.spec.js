import fs from 'node:fs';
import { test, expect } from './fixtures.js';

// K2 rows + E2+ tabbed detail (ADR-0010): defaults, honest labels, one-line
// Top / Flop, keyboard-operable tabs, positive-only tag features.
const RESORTS = JSON.parse(fs.readFileSync(new URL('../src/data/resorts_master.json', import.meta.url), 'utf8'));
const byId = (id) => RESORTS.find((r) => r.id === id);
const UNVERIFIED_SCORED = RESORTS.find((r) => r.match_unverified?.length && r.composite_score != null);
const UNVERIFIED_UNSCORED = RESORTS.find((r) => r.match_unverified?.length && r.composite_score == null);
const THIN = RESORTS.find((r) => ['google', 'hc', 'ta'].some((k) => r[`${k}_rating`] != null && r[`${k}_count`] < 20 && !r.match_unverified?.includes(k)));
const TAGGED = RESORTS.find((r) => r.hc_detail?.tag_codes?.includes('HOUSE_REEF'));
const WITH_SITE = RESORTS.find((r) => r.website);

async function boot(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('resort-card').first().waitFor();
  return errors;
}
const open = (page, id) => page.evaluate((x) => window.__filterStore.getState().selectResort(x), id);

test('K2 and tabs are the defaults', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('resort-card').first()).toHaveAttribute('data-variant', 'k2');
  await page.getByTestId('resort-card').first().click();
  await expect(page.getByTestId('detail-body')).toHaveAttribute('data-variant', 'tabs');
});

test('K2 row: stub, key grid, Top / Flop on one line each, nothing clipped', async ({ page }) => {
  const errors = await boot(page);
  const row = page.getByTestId('resort-card').first();
  await expect(row.getByTestId('score-stub')).toBeVisible();
  await expect(row.getByTestId('key-grid').locator('dt')).toHaveCount(9);
  const lines = await page.evaluate(() => [...document.querySelectorAll('[data-testid="top-flop"] li')].map((li) => {
    const text = li.querySelector('span[aria-hidden]:nth-child(2)');
    const col = li.closest('div').getBoundingClientRect();
    const r = text.getBoundingClientRect();
    return { t: text.textContent, oneLine: li.getBoundingClientRect().height < 24, inside: r.right <= col.right + 0.5, ellipsis: /…/.test(text.textContent) };
  }));
  expect(lines.length).toBeGreaterThan(0);
  for (const l of lines) expect(l, l.t).toEqual({ t: l.t, oneLine: true, inside: true, ellipsis: false });
  const grid = await page.evaluate(() => [...document.querySelectorAll('[data-testid="key-grid"] > div')].filter((d) => d.scrollWidth > d.clientWidth + 1).length);
  expect(grid).toBe(0);
  expect(errors).toEqual([]);
});

test('doubtful platform match is labelled and left out of the score', async ({ page }) => {
  await boot(page);
  await open(page, UNVERIFIED_SCORED.id);
  const stub = page.getByTestId('detail-body').getByTestId('score-stub');
  for (const key of UNVERIFIED_SCORED.match_unverified) {
    await expect(stub.getByTestId(`stub-${key}`)).toHaveAttribute('data-unverified', 'true');
    await expect(stub.getByTestId(`stub-${key}`)).toContainText('Match unverified · not scored');
  }
  // Only verified platforms are counted as ratings in the score.
  const counted = ['google', 'hc', 'ta'].filter((k) => UNVERIFIED_SCORED[`${k}_rating`] != null && !UNVERIFIED_SCORED.match_unverified.includes(k))
    .reduce((n, k) => n + UNVERIFIED_SCORED[`${k}_count`], 0);
  await expect(stub).toContainText(`${counted.toLocaleString('en-GB')} ratings in the score`);
});

test('resort whose only ratings are doubtful matches stays unscored', async ({ page }) => {
  test.skip(!UNVERIFIED_UNSCORED, 'no such resort');
  await boot(page);
  await open(page, UNVERIFIED_UNSCORED.id);
  const stub = page.getByTestId('detail-body').getByTestId('score-stub');
  await expect(stub.getByRole('img', { name: 'Not yet rated' })).toBeVisible();
  await expect(stub).toContainText('No ratings in the score yet');
});

test('thin rating says "few reviews"', async ({ page }) => {
  test.skip(!THIN, 'no thin rating');
  await boot(page);
  await open(page, THIN.id);
  const key = ['google', 'hc', 'ta'].find((k) => THIN[`${k}_rating`] != null && THIN[`${k}_count`] < 20);
  const line = page.getByTestId('detail-body').getByTestId(`stub-${key}`);
  await expect(line).toHaveAttribute('data-thin', 'true');
  await expect(line).toContainText('few reviews');
});

test('tabs: ARIA roles, roving focus with arrow keys, Home / End', async ({ page }) => {
  await boot(page);
  await open(page, byId('hrg-064')?.id ?? RESORTS[0].id);
  const list = page.getByRole('tablist');
  await expect(list.getByRole('tab')).toHaveCount(5);
  const ratings = page.getByTestId('tab-ratings');
  await expect(ratings).toHaveAttribute('aria-selected', 'true');
  await ratings.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('tab-guests')).toBeFocused();
  await expect(page.getByTestId('tab-guests')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', await page.getByTestId('tab-guests').getAttribute('id'));
  await page.keyboard.press('End');
  await expect(page.getByTestId('tab-data')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('tab-ratings')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByTestId('tab-ratings')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
});

test('features from HolidayCheck tags: yes at level C, absence is "not listed", never "no"', async ({ page }) => {
  test.skip(!TAGGED, 'no tagged resort');
  await boot(page);
  await open(page, TAGGED.id);
  await page.getByTestId('tab-fit').click();
  const reef = page.getByTestId('features').locator('[data-feature="house_reef"]');
  await expect(reef).toHaveAttribute('data-state', 'yes');
  await expect(reef).toContainText('C');
  // A tag-only feature that is not tagged is never shown as a "no".
  const states = await page.getByTestId('features').locator('[data-feature]').evaluateAll((els) => els.map((e) => [e.dataset.feature, e.dataset.state]));
  const tagOnly = ['house_reef', 'sandy_beach', 'private_beach', 'entertainment', 'quiet', 'step_free'];
  for (const [k, s] of states) if (tagOnly.includes(k)) expect(s, k).not.toBe('no');
});

test('Data tab links to the official website', async ({ page }) => {
  await boot(page);
  await open(page, WITH_SITE.id);
  await page.getByTestId('tab-data').click();
  await expect(page.getByTestId('tabs-website')).toHaveAttribute('href', WITH_SITE.website);
});

test('tabs detail flags conflicting values instead of hiding them', async ({ page }) => {
  const r = RESORTS.find((x) => Object.values(x.research?.facts ?? {}).some((f) => f.lvl === 'X'));
  test.skip(!r, 'no conflicts recorded');
  await boot(page);
  await open(page, r.id);
  const body = page.getByTestId('detail-body');
  let found = false;
  for (const t of ['ratings', 'guests', 'fit', 'stay', 'data']) {
    await page.getByTestId(`tab-${t}`).click();
    if (await body.locator('[data-level="X"]').count()) { found = true; break; }
  }
  expect(found).toBe(true);
});

test('tabs detail: missing facts read "—", never an invented value', async ({ page }) => {
  const r = RESORTS.find((x) => x.research && !x.research.facts.rooms);
  test.skip(!r, 'every researched resort has a room count');
  await boot(page);
  await open(page, r.id);
  const rooms = page.getByTestId('detail-body').getByTestId('key-grid').locator('div', { has: page.locator('dt', { hasText: /^Rooms$/ }) });
  await expect(rooms.locator('dd').first()).toHaveText('—');
});
