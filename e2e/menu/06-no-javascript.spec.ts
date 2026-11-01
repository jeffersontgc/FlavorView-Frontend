import { MODEL_DISH_SLUG } from './support/menu-data';
import { getBackground, getDishRow, getSheet, getSplash } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Without JavaScript: no splash, no switch, the whole menu readable, and a shared dish link renders its sheet open,
// above the dimmed menu, closing back to the menu with a plain link

const MODEL_DISH = 'Churrasco con chimichurri';

test.use({ javaScriptEnabled: false });

test.describe('without JavaScript', () => {
  test('the menu is readable', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    await expect(getSplash(page)).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: menus.carta.name })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Moneda de los precios' })).toBeHidden();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Entradas', 'Platos fuertes', 'Bebidas', 'Postres']);
    await expect(getDishRow(page, MODEL_DISH).locator('[data-for-currency]:visible')).toHaveText('C$ 480');
    await expect(getSheet(page)).toBeHidden();
  });

  test('a deep link renders the sheet open over the dimmed menu, and the X goes back to the menu', async ({ page, menus, menuUrl }, testInfo) => {
    await page.goto(menuUrl(menus.carta, `?plato=${MODEL_DISH_SLUG}`));
    const sheet = getSheet(page);
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('heading', { level: 2, name: MODEL_DISH })).toBeVisible();
    await expect(sheet.getByText('C$ 480', { exact: true })).toBeVisible();
    await expect(sheet.getByText('Término')).toBeVisible();
    await expect(page).toHaveTitle(`${MODEL_DISH} · La Casona`);

    // The scrim is on top of the cover, the logo and the tabs; the menu behind is inert
    for (const [x, y] of [[20, 20], [195, 60]] as const) {
      expect(await page.evaluate(([pointX, pointY]) => document.elementFromPoint(pointX, pointY)?.hasAttribute('data-sheet-backdrop'), [x, y])).toBe(true);
    }
    await expect(getBackground(page)).toHaveAttribute('inert', '');
    const screenshotPath = testInfo.outputPath('no-js-deep-link.png');
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach('no-js-deep-link', { path: screenshotPath, contentType: 'image/png' });

    await sheet.getByRole('link', { name: 'Cerrar' }).click();
    await expect(page).toHaveURL(menuUrl(menus.carta));
    await expect(getSheet(page)).toBeHidden();
    await expect(page).toHaveTitle('Menú de La Casona en Granada · Precios y fotos');
  });
});
