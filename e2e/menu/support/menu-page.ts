import type { BrowserContext, Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

// Locators and actions on the public menu page

export const getSheet = (page: Page): Locator => page.locator('dialog[data-dish-sheet]');
export const getSplash = (page: Page): Locator => page.locator('.splash');
export const getBackground = (page: Page): Locator => page.locator('[data-sheet-background]');
export const getDishRow = (page: Page, dishName: string): Locator =>
  page.locator('#fv-menu a[href^="?plato="]').filter({ has: page.getByRole('heading', { name: dishName, exact: true }) });
export const getTab = (page: Page, sectionName: string): Locator =>
  page.getByRole('navigation', { name: 'Categorías del menú' }).getByRole('link', { name: sectionName, exact: true });
export const getActiveTab = (page: Page): Locator => page.locator('[data-category-tabs] a[aria-current="location"]');

// The menu's photos: resized by the image endpoint, or the originals of the storage (the endpoint's fallback)
export const IMAGE_ENDPOINT_PATH = '/_image';
export const isMenuImageRequest = (url: URL): boolean => url.pathname === IMAGE_ENDPOINT_PATH || /\/files\/.+\.jpg$/.test(url.pathname);
// The app's stylesheets: render-blocking, so delaying them delays the first paint
export const isStylesheetRequest = (url: URL): boolean => url.pathname.endsWith('.css');

export const readScrollY =(page: Page): Promise<number> => page.evaluate(() => Math.round(window.scrollY));

// Scrolls so the row sits mid-screen: a non-zero offset that closing the sheet must give back exactly
export const scrollDishIntoView = async (page: Page, dishName: string): Promise<number> => {
  await getDishRow(page, dishName).evaluate((row) => row.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => readScrollY(page)).toBeGreaterThan(0);
  return readScrollY(page);
};

export const expectSheetOpen = async (page: Page, dishName: string): Promise<void> => {
  const sheet = getSheet(page);
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await expect(sheet.getByRole('heading', { level: 2, name: dishName })).toBeVisible();
  await expect.poll(() => sheet.evaluate((dialog) => dialog.matches(':modal'))).toBe(true);
  // The panel slides up for 300 ms: let it settle before measuring or dragging it
  await sheet.locator('[data-sheet-panel]').evaluate((panel) => Promise.all(panel.getAnimations().map((animation) => animation.finished)).then(() => undefined));
};

export const expectSheetClosed = async (page: Page): Promise<void> => {
  await expect(getSheet(page)).toHaveAttribute('data-state', 'closed');
  await expect(getSheet(page)).toBeHidden();
};

export const openDishByTap = async (page: Page, dishName: string): Promise<void> => {
  await getDishRow(page, dishName).tap();
  await expectSheetOpen(page, dishName);
};

const SWIPE_STEPS = 8;
const FRAME_MS = 16;

// Drags the grab area down with a finger.
// - Chromium: real touch events through CDP (a mouse drag gets a pointercancel under touch emulation).
// - WebKit: Playwright cannot drive a touch drag there, so the pointer events a finger produces are dispatched on the
//   grab area; pointer capture needs a real active pointer, so it is a no-op for this synthetic one.
export const swipeSheetDown = async (page: Page, distancePx: number): Promise<void> => {
  const grab = getSheet(page).locator('[data-sheet-grab]');
  const box = await grab.boundingBox();
  if (!box) throw new Error('Sheet grab area not visible');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  if (isChromium(page)) {
    const session = await page.context().newCDPSession(page);
    const touchAt = (pointY: number) => [{ x, y: pointY, id: 1 }];
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchAt(y) });
    for (let step = 1; step <= SWIPE_STEPS; step++) {
      // One move per frame, like a finger (no flick unless the distance says so)
      await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchAt(y + (distancePx * step) / SWIPE_STEPS) });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    return;
  }

  await grab.evaluate(
    async (element, { startX, startY, distance, steps }) => {
      element.setPointerCapture = () => undefined;
      const fire = (type: string, clientY: number): void => {
        element.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'touch', button: 0, clientX: startX, clientY }),
        );
      };
      const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));
      fire('pointerdown', startY);
      for (let step = 1; step <= steps; step++) {
        await nextFrame();
        fire('pointermove', startY + (distance * step) / steps);
      }
      fire('pointerup', startY + distance);
    },
    { startX: x, startY: y, distance: distancePx, steps: SWIPE_STEPS },
  );
};

export const isChromium = (page: Page): boolean => page.context().browser()?.browserType().name() === 'chromium';

// Lighthouse "Slow 4G": 150 ms RTT, 1.6 Mbps down, 750 Kbps up. Chromium throttles through CDP; WebKit has no
// throttling API, so every request gets the RTT through a route (bandwidth not emulated there)
export const SLOW_4G = { latencyMs: 150, downloadBytesPerSecond: (1.6 * 1024 * 1024) / 8, uploadBytesPerSecond: (750 * 1024) / 8 };

export const emulateSlow4g = async (page: Page, context: BrowserContext): Promise<void> => {
  if (isChromium(page)) {
    const session = await context.newCDPSession(page);
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: SLOW_4G.latencyMs,
      downloadThroughput: SLOW_4G.downloadBytesPerSecond,
      uploadThroughput: SLOW_4G.uploadBytesPerSecond,
    });
    return;
  }
  await page.route('**/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_4G.latencyMs));
    await route.fallback();
  });
};
