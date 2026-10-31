import type { Page } from '@playwright/test';
import { getDishRow, openDishByTap } from './support/menu-page';
import { CURRENCY_STORAGE_PREFIX, expect, test } from './support/menu-test';

// Currency switch: C$ by default, US$ remembered per restaurant, and a remembered US$ is already on screen before
// any bundled script runs (no C$ → US$ flash)

const CHURRASCO = 'Churrasco con chimichurri';
const BUNDLED_SCRIPTS = '**/_astro/*.js';
// --color-paper: the page background, and the text of the pressed currency button
const PAPER_COLOR = 'rgb(251, 248, 243)';

const getCurrencyButton = (page: Page, label: 'C$' | 'US$') =>
  page.getByRole('group', { name: 'Moneda de los precios' }).getByRole('button', { name: label, exact: true });

const getVisiblePrice = (page: Page, dishName: string) =>
  getDishRow(page, dishName).locator('[data-for-currency]:visible');

test.describe('currency', () => {
  test.beforeEach(async ({ page, menus, skipSplash }) => {
    await skipSplash(page, menus.carta);
  });

  test('switches prices to US$ and back, in the rows and the sheet', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await expect(getVisiblePrice(page, CHURRASCO)).toHaveText('C$ 480');
    await expect(getCurrencyButton(page, 'C$')).toHaveAttribute('aria-pressed', 'true');

    await getCurrencyButton(page, 'US$').tap();
    await expect(getVisiblePrice(page, CHURRASCO)).toHaveText('US$ 13.11');
    await expect(getCurrencyButton(page, 'US$')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-currency', 'USD');

    await openDishByTap(page, CHURRASCO);
    const sheet = page.locator('dialog[data-dish-sheet]');
    await expect(sheet.getByText('US$ 13.11', { exact: true })).toBeVisible();
    await expect(sheet.getByText('≈ C$ 480', { exact: true })).toBeVisible();
    await expect(sheet.getByText('+ US$ 1.09', { exact: true })).toBeVisible();
  });

  test('persists across a reload, with the US$ price visible before the scripts run', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await getCurrencyButton(page, 'US$').tap();
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), `${CURRENCY_STORAGE_PREFIX}${menus.carta.slug}`)).toBe('USD');

    // Hold every bundled module until the price was checked: only the server HTML and the inline head scripts run
    let releaseScripts: () => void = () => undefined;
    const scriptsHeld = new Promise<void>((resolve) => {
      releaseScripts = resolve;
    });
    let heldScripts = 0;
    await page.route(BUNDLED_SCRIPTS, async (route) => {
      heldScripts += 1;
      await scriptsHeld;
      await route.fallback();
    });

    await page.reload({ waitUntil: 'commit' });
    // The stylesheet is render-blocking: nothing is painted before it applies, so that is when to look
    await expect(page.locator('body')).toHaveCSS('background-color', PAPER_COLOR);
    await expect(getVisiblePrice(page, CHURRASCO)).toHaveText('US$ 13.11');
    await expect(page.locator('html')).toHaveAttribute('data-currency', 'USD');
    // Pressed look from CSS alone
    await expect(getCurrencyButton(page, 'US$')).toHaveCSS('color', PAPER_COLOR);
    await expect.poll(() => heldScripts).toBeGreaterThan(0);

    releaseScripts();
    await page.waitForLoadState('load');
    await expect(getCurrencyButton(page, 'US$')).toHaveAttribute('aria-pressed', 'true');
    await expect(getVisiblePrice(page, CHURRASCO)).toHaveText('US$ 13.11');
  });

  test('the choice belongs to that restaurant only', async ({ page, menus, menuUrl, skipSplash }) => {
    await page.goto(menuUrl(menus.carta));
    await getCurrencyButton(page, 'US$').tap();
    await skipSplash(page, menus.bare);
    await page.goto(menuUrl(menus.bare));
    await expect(getVisiblePrice(page, 'Capuchino')).toHaveText('C$ 60');
  });
});
