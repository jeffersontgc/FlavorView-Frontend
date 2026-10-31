import { EMPTY_CATEGORY_NAME } from './support/menu-data';
import { getActiveTab, getTab, readScrollY } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Category tabs: sticky, follow the scroll (scrollspy) and jump to their section

const VISIBLE_SECTIONS = ['Entradas', 'Platos fuertes', 'Bebidas', 'Postres'];
// The section heading lands just under the sticky tabs (about 48 px tall)
const MAX_HEADING_TOP_PX = 120;
const LAST_SECTION = 'Postres';

test.describe('category tabs', () => {
  test.beforeEach(async ({ page, menus, menuUrl, skipSplash }) => {
    await skipSplash(page, menus.carta);
    await page.goto(menuUrl(menus.carta));
  });

  test('list the sections with dishes only (an empty category is hidden)', async ({ page }) => {
    const tabs = page.getByRole('navigation', { name: 'Categorías del menú' }).getByRole('link');
    await expect(tabs).toHaveText(VISIBLE_SECTIONS);
    await expect(page.getByRole('heading', { level: 2, name: EMPTY_CATEGORY_NAME })).toHaveCount(0);
    await expect(getActiveTab(page)).toHaveText('Entradas');
  });

  test('follow the scroll', async ({ page }) => {
    // Platos fuertes is long enough to reach the line under the tabs on every phone
    await page.getByRole('heading', { level: 2, name: 'Platos fuertes' }).evaluate((heading) => {
      window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 60, behavior: 'instant' });
    });
    await expect(getActiveTab(page)).toHaveText('Platos fuertes');

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(getActiveTab(page)).toHaveText('Entradas');

    // The last section is short: reaching the end of the page makes it current
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(getActiveTab(page)).toHaveText('Postres');
  });

  for (const sectionName of ['Bebidas', 'Platos fuertes', 'Postres']) {
    test(`a tap on "${sectionName}" jumps to its section`, async ({ page }) => {
      await getTab(page, sectionName).tap();
      const heading = page.getByRole('heading', { level: 2, name: sectionName });
      // The last section is too short to reach the top: the page just scrolls to its end
      if (sectionName !== LAST_SECTION) {
        await expect
          .poll(() => heading.evaluate((element) => Math.round(element.getBoundingClientRect().top)))
          .toBeLessThan(MAX_HEADING_TOP_PX);
      }
      await expect(heading).toBeInViewport();
      await expect(getActiveTab(page)).toHaveText(sectionName);
      expect(await readScrollY(page)).toBeGreaterThan(0);
      // The tabs stay stuck on top
      await expect(page.getByRole('navigation', { name: 'Categorías del menú' })).toBeInViewport();
    });
  }
});
