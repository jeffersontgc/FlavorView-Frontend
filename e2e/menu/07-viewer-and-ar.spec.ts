import type { Page } from '@playwright/test';
import { getSheet, openDishByTap, scrollDishIntoView } from './support/menu-page';
import { expect, test } from './support/menu-test';

// 3D viewer and "Ver en mi mesa": <model-viewer> is never part of the page load, only of opening a dish with a
// model; the eye button shows only when the phone can open AR (canActivateAR, stubbed here: headless browsers
// have no AR)

const MODEL_DISH = 'Churrasco con chimichurri';
const PHOTO_DISH = 'Pollo asado';
const MODEL_VIEWER_CHUNK = /\/_astro\/model-viewer\.[^/]+\.js$/;
const MODEL_FILE = /\/plate\.glb$/;

// Overrides the getter on the <model-viewer> class as soon as the library defines it
const stubCanActivateAr = async (page: Page, canActivateAr: boolean): Promise<void> => {
  await page.addInitScript((value) => {
    const define = customElements.define.bind(customElements);
    customElements.define = (name, constructor, options) => {
      if (name === 'model-viewer') {
        Object.defineProperty(constructor.prototype, 'canActivateAR', { configurable: true, get: () => value });
      }
      define(name, constructor, options);
    };
  }, canActivateAr);
};

const collectRequests = (page: Page): string[] => {
  const urls: string[] = [];
  page.on('request', (request) => urls.push(request.url()));
  return urls;
};

test.describe('3D viewer and AR button', () => {
  test.beforeEach(async ({ page, menus, skipSplash }) => {
    await skipSplash(page, menus.carta);
  });

  test('model-viewer is not loaded with the page, only when a dish with a model opens', async ({ page, menus, menuUrl }) => {
    const requests = collectRequests(page);
    await page.goto(menuUrl(menus.carta));
    await page.waitForLoadState('networkidle');
    expect(requests.filter((url) => MODEL_VIEWER_CHUNK.test(url) || MODEL_FILE.test(url))).toEqual([]);

    // A dish without a model does not load it either
    await scrollDishIntoView(page, PHOTO_DISH);
    await openDishByTap(page, PHOTO_DISH);
    await page.keyboard.press('Escape');
    await expect(getSheet(page)).toHaveAttribute('data-state', 'closed');
    expect(requests.some((url) => MODEL_VIEWER_CHUNK.test(url))).toBe(false);

    await scrollDishIntoView(page, MODEL_DISH);
    await openDishByTap(page, MODEL_DISH);
    await expect.poll(() => requests.some((url) => MODEL_VIEWER_CHUNK.test(url))).toBe(true);
    await expect.poll(() => requests.some((url) => MODEL_FILE.test(url))).toBe(true);
    await expect.poll(() => page.evaluate(() => customElements.get('model-viewer') !== undefined)).toBe(true);
  });

  for (const canActivateAr of [true, false]) {
    test(`the eye button is ${canActivateAr ? 'shown' : 'hidden'} when canActivateAR is ${canActivateAr}`, async ({ page, menus, menuUrl }) => {
      await stubCanActivateAr(page, canActivateAr);
      await page.goto(menuUrl(menus.carta));
      await scrollDishIntoView(page, MODEL_DISH);
      await openDishByTap(page, MODEL_DISH);

      const viewer = getSheet(page).locator('model-viewer');
      await expect.poll(() => viewer.evaluate((element) => (element as HTMLElement & { loaded?: boolean }).loaded === true), { timeout: 30_000 }).toBe(true);
      const arButton = getSheet(page).getByRole('button', { name: 'Ver en mi mesa' });
      if (canActivateAr) await expect(arButton).toBeVisible();
      else await expect(arButton).toBeHidden();
      // The library's own AR button never shows
      expect(await viewer.evaluate((element) => element.shadowRoot?.querySelector('[part="default-ar-button"]')?.checkVisibility() ?? false)).toBe(false);
    });
  }
});
