import type { Page } from '@playwright/test';
import { MODEL_DISH_SLUG, PHOTO_DISH_SLUG } from './support/menu-data';
import {
  expectSheetClosed,
  expectSheetOpen,
  getBackground,
  getDishRow,
  getSheet,
  isChromium,
  openDishByTap,
  readScrollY,
  scrollDishIntoView,
  swipeSheetDown,
} from './support/menu-page';
import { expect, test } from './support/menu-test';

// Dish sheet: opened by a tap or a shared link, closed with back, the X, Esc or a swipe; the menu keeps its place,
// the page behind is dimmed, inert and locked, and the title follows the sheet.

const PHOTO_DISH = 'Pollo asado';
const MODEL_DISH = 'Churrasco con chimichurri';
const MENU_TITLE = 'Menú de La Casona en Granada · Precios y fotos';
const SWIPE_CLOSE_PX = 220;
const SWIPE_SPRING_BACK_PX = 50;

type CloseMethod = 'back' | 'x' | 'escape' | 'swipe';

const closeSheet = async (page: Page, method: CloseMethod): Promise<void> => {
  if (method === 'back') await page.goBack();
  if (method === 'x') await getSheet(page).getByRole('link', { name: 'Cerrar' }).tap();
  if (method === 'escape') await page.keyboard.press('Escape');
  if (method === 'swipe') await swipeSheetDown(page, SWIPE_CLOSE_PX);
};

const expectPageLocked = async (page: Page, lockedScrollY: number): Promise<void> => {
  // The body is pinned at the saved offset; trying to scroll the page does nothing
  await expect.poll(() => page.evaluate(() => document.body.style.position)).toBe('fixed');
  expect(await page.evaluate(() => document.body.style.top)).toBe(`-${lockedScrollY}px`);
  await page.evaluate(() => window.scrollTo({ top: 99999, behavior: 'instant' }));
  expect(await readScrollY(page)).toBe(0);
  if (isChromium(page)) {
    await page.mouse.move(20, 20);
    await page.mouse.wheel(0, 800);
    expect(await readScrollY(page)).toBe(0);
    expect(await page.evaluate(() => document.body.style.top)).toBe(`-${lockedScrollY}px`);
  }
};

test.describe('dish sheet', () => {
  test.beforeEach(async ({ page, menus, skipSplash }) => {
    await skipSplash(page, menus.carta);
  });

  test('opens by tap over a dimmed, inert and locked menu, with its title, and no scrollbar', async ({ page, menus, menuUrl }, testInfo) => {
    await page.goto(menuUrl(menus.carta));
    const scrollY = await scrollDishIntoView(page, PHOTO_DISH);

    await openDishByTap(page, PHOTO_DISH);
    await expect(page).toHaveURL(new RegExp(`\\?plato=${PHOTO_DISH_SLUG}$`));
    await expect(page).toHaveTitle(`${PHOTO_DISH} · La Casona`);

    // Scrim: the backdrop covers what is above the panel, is dark and translucent
    const backdrop = getSheet(page).locator('[data-sheet-backdrop]');
    await expect(backdrop).toBeVisible();
    await expect.poll(() => backdrop.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
    const backdropColor = await backdrop.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(backdropColor).toMatch(/rgba?\(|color\(|oklab\(/);
    expect(backdropColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(await page.evaluate(() => document.elementFromPoint(20, 20)?.hasAttribute('data-sheet-backdrop'))).toBe(true);

    // The cover, the currency switch and the menu do not act interactive
    await expect(getBackground(page)).toHaveJSProperty('inert', true);

    // No visible scrollbar in the panel
    const panel = getSheet(page).locator('[data-sheet-panel]');
    expect(await panel.evaluate((element: HTMLElement) => element.offsetWidth - element.clientWidth)).toBe(0);

    await expectPageLocked(page, scrollY);
    const screenshotPath = testInfo.outputPath('sheet-open-scrim.png');
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach('sheet-open-scrim', { path: screenshotPath, contentType: 'image/png' });
  });

  for (const method of ['back', 'x', 'escape', 'swipe'] as const) {
    test(`closes with ${method}, keeps the menu position and restores the title`, async ({ page, menus, menuUrl }) => {
      await page.goto(menuUrl(menus.carta));
      const historyLength = await page.evaluate(() => window.history.length);
      const scrollY = await scrollDishIntoView(page, PHOTO_DISH);
      await openDishByTap(page, PHOTO_DISH);

      await closeSheet(page, method);

      await expectSheetClosed(page);
      await expect(page).toHaveURL(menuUrl(menus.carta));
      await expect(page).toHaveTitle(MENU_TITLE);
      await expect.poll(() => readScrollY(page)).toBe(scrollY);
      await expect(getBackground(page)).toHaveJSProperty('inert', false);
      expect(await page.evaluate(() => document.body.getAttribute('style'))).toBeNull();
      // Back closed the pushed entry: still on the menu, not one page further back
      expect(await page.evaluate(() => window.history.length)).toBe(historyLength + 1);
      await expect(getDishRow(page, PHOTO_DISH)).toBeFocused();
    });
  }

  test('a short swipe springs back and keeps the sheet open', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await openDishByTap(page, PHOTO_DISH);
    await swipeSheetDown(page, SWIPE_SPRING_BACK_PX);
    await expect(getSheet(page)).toHaveAttribute('data-state', 'open');
    await expect.poll(() => getSheet(page).locator('[data-sheet-panel]').evaluate((element) => element.style.transform)).toBe('');
  });

  test('opens from a deep link, and closing stays on the menu with its title', async ({ page, menus, menuUrl }, testInfo) => {
    await page.goto(menuUrl(menus.carta, `?plato=${MODEL_DISH_SLUG}`));
    await expectSheetOpen(page, MODEL_DISH);
    await expect(page).toHaveTitle(`${MODEL_DISH} · La Casona`);
    await expect(getBackground(page)).toHaveJSProperty('inert', true);
    // A deep link opens straight on the dish: no splash over it
    await expect(page.locator('html')).not.toHaveAttribute('data-splash', /.*/);
    // At the top of the page: the cover and the currency switch sit under the scrim
    expect(await page.evaluate(() => document.elementFromPoint(window.innerWidth - 30, 24)?.hasAttribute('data-sheet-backdrop'))).toBe(true);
    const screenshotPath = testInfo.outputPath('deep-link-scrim.png');
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach('deep-link-scrim', { path: screenshotPath, contentType: 'image/png' });
    const historyLength = await page.evaluate(() => window.history.length);

    await getSheet(page).getByRole('link', { name: 'Cerrar' }).tap();

    await expectSheetClosed(page);
    await expect(page).toHaveURL(menuUrl(menus.carta));
    await expect(page).toHaveTitle(MENU_TITLE);
    expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
    await expect(getBackground(page)).toHaveJSProperty('inert', false);

    // The menu works normally afterwards
    await scrollDishIntoView(page, PHOTO_DISH);
    await openDishByTap(page, PHOTO_DISH);
    await page.keyboard.press('Escape');
    await expectSheetClosed(page);
    await expect(page).toHaveTitle(MENU_TITLE);
  });

  test('a shared dish link opened in a fresh tab: back closes the sheet and stays on the menu', async ({ context, menus, menuUrl, skipSplash }) => {
    const freshPage = await context.newPage();
    await skipSplash(freshPage, menus.carta);
    await freshPage.goto(menuUrl(menus.carta, `?plato=${PHOTO_DISH_SLUG}`));
    await expectSheetOpen(freshPage, PHOTO_DISH);
    await freshPage.evaluate(() => Object.assign(window, { __sameDocument: true }));

    await freshPage.goBack();

    await expectSheetClosed(freshPage);
    await expect(freshPage).toHaveURL(menuUrl(menus.carta));
    await expect(freshPage).toHaveTitle(MENU_TITLE);
    await expect(freshPage.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
    await expect(getBackground(freshPage)).toHaveJSProperty('inert', false);
    // Closed in place: the same document, not a new load of the menu
    expect(await freshPage.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
    await freshPage.close();
  });

  test('after a reload with the sheet open, closing stays on this page', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await openDishByTap(page, PHOTO_DISH);
    await page.reload();
    await expectSheetOpen(page, PHOTO_DISH);
    await page.evaluate(() => Object.assign(window, { __sameDocument: true }));

    await getSheet(page).getByRole('link', { name: 'Cerrar' }).tap();

    await expectSheetClosed(page);
    await expect(page).toHaveURL(menuUrl(menus.carta));
    expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
  });

  test('back and forward follow the URL', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await openDishByTap(page, PHOTO_DISH);
    await page.goBack();
    await expectSheetClosed(page);
    await page.goForward();
    await expectSheetOpen(page, PHOTO_DISH);
    await expect(page).toHaveTitle(`${PHOTO_DISH} · La Casona`);
  });
});
