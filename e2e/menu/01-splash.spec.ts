import { emulateSlow4g, getSplash } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Splash: first load of the session only, logo (or initial) and name, gone by 2.5 s whatever the network does.
// Times come from the page clock (performance.now(), 0 = navigation start): an init script records when the script
// starts the fade, and, frame by frame, when the splash stops being visible (by the script or by the CSS cap).

const SPLASH_MAX_MS = 2500;
// Timer and frame jitter of a loaded test machine
const TIMING_TOLERANCE_MS = 150;
const IMAGE_DELAY_MS = 1200;

type SplashTimes = { leavingAt: number | null; goneAt: number | null };

const recordSplashTimes = (): void => {
  const times: SplashTimes = { leavingAt: null, goneAt: null };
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
  // First rendered frame without the splash. On a slow network the first paint can come after the script already
  // dismissed it: then the splash is simply never painted, and that first frame is when it is "gone"
  const watch = (): void => {
    const splash = document.querySelector('.splash');
    if (splash && !isShown(splash)) {
      times.goneAt = performance.now();
      return;
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
};

const readSplashTimes = (page: import('@playwright/test').Page): Promise<SplashTimes> =>
  page.evaluate(() => (window as unknown as { __splashTimes: SplashTimes }).__splashTimes);

test.describe('splash', () => {
  test('the QR URL shows the splash with logo and name, then the menu', async ({ page, menus, menuUrl }) => {
    await page.addInitScript(recordSplashTimes);
    // Images arriving after 1.2 s keep the splash up long enough to look at it
    await page.route('**/files/**/*.jpg', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, IMAGE_DELAY_MS));
      await route.fallback();
    });
    await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });

    const splash = getSplash(page);
    await expect(splash).toBeVisible();
    await expect(splash.locator('img')).toHaveAttribute('src', menus.carta.logoUrl ?? '');
    await expect(splash.getByText(menus.carta.name, { exact: true })).toBeVisible();

    await expect(splash).toBeHidden({ timeout: SPLASH_MAX_MS + 2000 });
    await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Entradas' })).toBeVisible();

    const { leavingAt, goneAt } = await readSplashTimes(page);
    expect(leavingAt).not.toBeNull();
    // Waited for the images (and so never shorter than the 600 ms minimum), gone by 2.5 s
    expect(leavingAt ?? 0).toBeGreaterThanOrEqual(IMAGE_DELAY_MS - TIMING_TOLERANCE_MS);
    expect(goneAt ?? Infinity).toBeLessThanOrEqual(SPLASH_MAX_MS + TIMING_TOLERANCE_MS);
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

  for (const imageFailure of ['blocked', 'hanging'] as const) {
    test(`slow 4G with ${imageFailure} images: the splash is gone by 2.5 s and the menu is usable`, async ({ page, context, menus, menuUrl }) => {
      await emulateSlow4g(page, context);
      await page.route('**/files/**/*.jpg', (route) => (imageFailure === 'blocked' ? route.abort('blockedbyclient') : undefined));
      await page.addInitScript(recordSplashTimes);

      await page.goto(menuUrl(menus.carta), { waitUntil: 'commit' });
      await expect.poll(async () => (await readSplashTimes(page)).goneAt, { timeout: SPLASH_MAX_MS + 3000 }).not.toBeNull();
      await expect(getSplash(page)).toBeHidden();

      const { leavingAt, goneAt } = await readSplashTimes(page);
      // The splash was on (first load of the session) and its script ran
      expect(leavingAt).not.toBeNull();
      expect(goneAt ?? Infinity).toBeLessThanOrEqual(SPLASH_MAX_MS + TIMING_TOLERANCE_MS);
      await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
      await expect(page.getByRole('heading', { level: 3, name: 'Vigorón' })).toBeVisible();
    });
  }
});
