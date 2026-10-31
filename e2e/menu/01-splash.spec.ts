import type { Page } from '@playwright/test';
import { emulateSlow4g, getSplash, isMenuImageRequest, isStylesheetRequest } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Splash: first load of the session only, logo (or initial) and name. Once painted it stays at least 600 ms (from that
// first paint), and it is gone by 2.5 s from the navigation whatever the network does; a first paint too late for
// both skips it. Times come from the page clock (performance.now(), 0 = navigation start): an init script records,
// right after each frame is painted, whether the splash was on screen, and when the script started the fade.

const SPLASH_MIN_MS = 600;
const SPLASH_MAX_MS = 2500;
// Latest first paint that still shows the splash: 2.5 s cap - 250 ms fade - 600 ms minimum
const SPLASH_LATEST_PAINT_MS = 1650;
// Timer and frame jitter of a loaded test machine
const TIMING_TOLERANCE_MS = 150;
// One frame (and rounding) between the painted frame and the mark the page script takes in it
const FRAME_TOLERANCE_MS = 20;
const IMAGE_DELAY_MS = 1200;
// Render-blocking CSS held back: the first paint comes after it, as on a slow phone network
const LATE_PAINT_CSS_DELAY_MS = 1000;
const TOO_LATE_CSS_DELAY_MS = 2000;

type SplashTimes = { shownAt: number | null; leavingAt: number | null; goneAt: number | null };

const recordSplashTimes = (): void => {
  const times: SplashTimes = { shownAt: null, leavingAt: null, goneAt: null };
  Object.assign(window, { __splashTimes: times });
  new MutationObserver(() => {
    const state = document.documentElement.getAttribute('data-splash');
    if (state === 'leaving' && times.leavingAt === null) times.leavingAt = performance.now();
    // The init script may run before <html> exists: watch the whole document
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-splash'] });
  const isShown = (element: Element): boolean => {
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0;
  };
  // A task queued from a frame callback runs once that frame is painted: what it sees is what the diner saw, at the
  // frame's time. `shownAt`: first painted frame with the splash; `goneAt`: first one without it (if it was never
  // painted, the first frame of the page)
  const watch = (frameTime: number): void => {
    setTimeout(() => {
      const splash = document.querySelector('.splash');
      if (splash && isShown(splash)) times.shownAt ??= frameTime;
      else if (splash) {
        times.goneAt = frameTime;
        return;
      }
      requestAnimationFrame(watch);
    }, 0);
  };
  requestAnimationFrame(watch);
};

const readSplashTimes = (page: Page): Promise<SplashTimes> =>
  page.evaluate(() => (window as unknown as { __splashTimes: SplashTimes }).__splashTimes);

const waitUntilSplashGone = async (page: Page): Promise<SplashTimes> => {
  await expect.poll(async () => (await readSplashTimes(page)).goneAt, { timeout: SPLASH_MAX_MS + 5000 }).not.toBeNull();
  return readSplashTimes(page);
};

// Painted, seen for the full minimum, gone by the cap
const expectSplashSeenInBounds = ({ shownAt, leavingAt, goneAt }: SplashTimes): void => {
  expect(shownAt, 'the splash was never painted').not.toBeNull();
  expect(leavingAt, 'the splash script never started the fade').not.toBeNull();
  expect((leavingAt ?? 0) - (shownAt ?? 0)).toBeGreaterThanOrEqual(SPLASH_MIN_MS - FRAME_TOLERANCE_MS);
  expect(goneAt ?? Infinity).toBeLessThanOrEqual(SPLASH_MAX_MS + TIMING_TOLERANCE_MS);
};

const holdStylesheets = (page: Page, delayMs: number): Promise<void> =>
  page.route(isStylesheetRequest, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fallback();
  });

test.describe('splash', () => {
  test('the QR URL shows the splash with logo and name, then the menu', async ({ page, menus, menuUrl }) => {
    await page.addInitScript(recordSplashTimes);
    // Images arriving after 1.2 s keep the splash up long enough to look at it
    await page.route(isMenuImageRequest, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, IMAGE_DELAY_MS));
      await route.fallback();
    });
    await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });

    const splash = getSplash(page);
    await expect(splash).toBeVisible();
    await expect(splash.locator('img')).toHaveAttribute('src', /\/_image\?href=/);
    await expect(splash.getByText(menus.carta.name, { exact: true })).toBeVisible();

    await expect(splash).toBeHidden({ timeout: SPLASH_MAX_MS + 2000 });
    await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Entradas' })).toBeVisible();

    const times = await waitUntilSplashGone(page);
    expectSplashSeenInBounds(times);
    // Waited for the images
    expect(times.leavingAt ?? 0).toBeGreaterThanOrEqual(IMAGE_DELAY_MS - TIMING_TOLERANCE_MS);
  });

  test('a late first paint still shows the splash for the full 600 ms', async ({ page, menus, menuUrl }) => {
    await page.addInitScript(recordSplashTimes);
    await holdStylesheets(page, LATE_PAINT_CSS_DELAY_MS);
    await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });

    const times = await waitUntilSplashGone(page);
    const diag = await page.evaluate(() => ({ mark: performance.getEntriesByName("fv-splash-painted").map((e) => e.startTime), paints: performance.getEntriesByType("paint").map((e) => e.name + "@" + Math.round(e.startTime)), nav: (() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { resp: Math.round(n.responseEnd), dcl: Math.round(n.domContentLoadedEventEnd) } : null; })(), css: performance.getEntriesByType("resource").filter((e) => e.name.endsWith(".css")).map((e) => Math.round(e.startTime) + "-" + Math.round(e.responseEnd)) }));
    console.log("[diag-late]", JSON.stringify({ times, diag }));
    expect(times.shownAt ?? 0).toBeGreaterThanOrEqual(LATE_PAINT_CSS_DELAY_MS);
    expectSplashSeenInBounds(times);
  });

  test('a first paint too late for the full 600 ms skips the splash instead of flashing it', async ({ page, menus, menuUrl }) => {
    await page.addInitScript(recordSplashTimes);
    await holdStylesheets(page, TOO_LATE_CSS_DELAY_MS);
    await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });

    const { shownAt, goneAt } = await waitUntilSplashGone(page);
    expect(shownAt).toBeNull();
    expect(goneAt ?? 0).toBeGreaterThan(SPLASH_LATEST_PAINT_MS);
    await expect(page.locator('html')).not.toHaveAttribute('data-splash', /.*/);
    await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
  });

  test('shows only on the first load of the session', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await expect(getSplash(page)).toBeHidden({ timeout: SPLASH_MAX_MS + 2000 });

    await page.reload();
    await expect(page.locator('html')).not.toHaveAttribute('data-splash', /.*/);
    await expect(getSplash(page)).toBeHidden();
  });

  test('a restaurant without a logo shows its initial on the brand color', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.bare), { waitUntil: 'commit' });
    const splash = getSplash(page);
    await expect(splash).toBeVisible();
    await expect(splash.locator('img')).toHaveCount(0);
    await expect(splash.getByText('C', { exact: true })).toBeVisible();
    await expect(splash.getByText(menus.bare.name, { exact: true })).toBeVisible();
  });

  test('the menu under the splash is out of the Tab order until it leaves', async ({ page, menus, menuUrl }) => {
    await page.route(isMenuImageRequest, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, IMAGE_DELAY_MS));
      await route.fallback();
    });
    await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });
    const background = page.locator('[data-sheet-background]');
    await expect(getSplash(page)).toBeVisible();
    await expect(background).toHaveJSProperty('inert', true);
    await expect(getSplash(page)).toBeHidden({ timeout: SPLASH_MAX_MS + 2000 });
    await expect(background).toHaveJSProperty('inert', false);
  });

  for (const imageFailure of ['blocked', 'hanging'] as const) {
    test(`slow 4G with ${imageFailure} images: seen for 600 ms, gone by 2.5 s, and the menu is usable`, async ({ page, context, menus, menuUrl }) => {
      await emulateSlow4g(page, context);
      // A hanging route is never answered
      await page.route(isMenuImageRequest, (route) => (imageFailure === 'blocked' ? route.abort('blockedbyclient') : undefined));
      await page.addInitScript(recordSplashTimes);

      await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });
      const times = await waitUntilSplashGone(page);
      await expect(getSplash(page)).toBeHidden();

      expectSplashSeenInBounds(times);
      await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
      await expect(page.getByRole('heading', { level: 3, name: 'Vigorón' })).toBeVisible();
    });
  }
});
