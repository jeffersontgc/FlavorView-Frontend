import { getRuntime } from '../support/runtime';
import { getDishRow, getSheet, openDishByTap } from './support/menu-page';
import { expect, test } from './support/menu-test';

// The states around the happy path: sold-out dish, a bare restaurant with a light brand, and the status pages

const INK_RGB = 'rgb(31, 26, 22)';
const NO_STORE = 'no-store';

test.describe('menu states', () => {
  test('an unavailable dish says so in the row and in the sheet, with the price struck through', async ({ page, menus, menuUrl, skipSplash }) => {
    await skipSplash(page, menus.carta);
    await page.goto(menuUrl(menus.carta));
    const row = getDishRow(page, 'Quesillo');
    await expect(row.getByText('Agotado por hoy')).toBeVisible();
    await expect(row.locator('p', { has: page.locator('[data-for-currency]') })).toHaveCSS('text-decoration-line', 'line-through');

    await openDishByTap(page, 'Quesillo');
    await expect(getSheet(page).getByText('Agotado por hoy')).toBeVisible();
  });

  test('a restaurant with no logo, no cover and a light brand color still looks complete and legible', async ({ page, menus, menuUrl, skipSplash }, testInfo) => {
    await skipSplash(page, menus.bare);
    const response = await page.goto(menuUrl(menus.bare));
    expect(response?.status()).toBe(200);

    const header = page.locator('header');
    await expect(header.getByRole('heading', { level: 1, name: menus.bare.name })).toBeVisible();
    // Brand tint with glows in place of the photo, the initial in place of the logo
    await expect(header.locator('.cover-tint')).toBeVisible();
    await expect(header.locator('img')).toHaveCount(0);
    const initial = header.getByText('C', { exact: true });
    await expect(initial).toBeVisible();
    // Light brand: dark ink on it, not white
    await expect(initial).toHaveCSS('color', INK_RGB);
    await expect(page.locator('html')).toHaveAttribute('style', /--brand: #F2C94C; --brand-ink: #1F1A16; --brand-text: #1F1A16/);

    // The dish without a photo takes the whole row, with no empty image box
    const textOnlyRow = getDishRow(page, 'Café de olla');
    await expect(textOnlyRow.locator('img')).toHaveCount(0);
    await expect(textOnlyRow).toBeVisible();
    // No broken images anywhere
    expect(
      await page.evaluate(() => Array.from(document.images).filter((image) => image.complete && image.naturalWidth === 0 && image.loading !== 'lazy').length),
    ).toBe(0);
    const screenshotPath = testInfo.outputPath('bare-light-brand.png');
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach('bare-light-brand', { path: screenshotPath, contentType: 'image/png' });
  });

  test('an unknown slug answers 404 "No encontramos este menú"', async ({ page }) => {
    const response = await page.goto(`${getRuntime().webUrl}/menu/e2e-no-existe-este-menu`);
    expect(response?.status()).toBe(404);
    expect(response?.headers()['cache-control']).toBe(NO_STORE);
    await expect(page.getByRole('heading', { level: 1, name: 'No encontramos este menú' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('an inactive restaurant shows the unavailable page, without its data', async ({ page, menus, menuUrl }) => {
    const response = await page.goto(menuUrl(menus.inactive));
    expect(response?.status()).toBe(404);
    expect(response?.headers()['cache-control']).toBe(NO_STORE);
    await expect(page.getByRole('heading', { level: 1, name: 'Este menú no está disponible por ahora' })).toBeVisible();
    await expect(page.getByText(menus.inactive.name)).toHaveCount(0);
  });

  test('with the API down the page answers 503 with a retry link', async ({ page, menus }) => {
    const path = `/menu/${menus.carta.slug}`;
    const response = await page.goto(`${getRuntime().webApiDownUrl}${path}`);
    expect(response?.status()).toBe(503);
    expect(response?.headers()['cache-control']).toBe(NO_STORE);
    await expect(page.getByRole('heading', { level: 1, name: 'No pudimos cargar el menú' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Reintentar' })).toHaveAttribute('href', path);
  });

  test('a served menu is cacheable for a minute', async ({ page, menus, menuUrl, skipSplash }) => {
    await skipSplash(page, menus.carta);
    const response = await page.goto(menuUrl(menus.carta));
    expect(response?.headers()['cache-control']).toBe('public, s-maxage=60, stale-while-revalidate=300');
  });
});
