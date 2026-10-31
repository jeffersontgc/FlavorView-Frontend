import { test as base, expect, type Page } from '@playwright/test';
import { closeE2ePool } from '../../support/database';
import { getRuntime } from '../../support/runtime';
import { deleteMenus, seedMenus, type SeededMenu, type SeededMenus } from './menu-seed';

// Public menu specs: the browser is the project's phone (Pixel 7 on Chromium, iPhone 14 on WebKit), the menus are
// seeded once per worker, and `menuUrl` points at the suite's own apps/web build.

type MenuWorkerFixtures = { menus: SeededMenus };
type MenuTestFixtures = {
  menuUrl: (menu: SeededMenu, query?: string) => string;
  // Marks the splash as already seen in this tab's session, for specs that are not about the splash
  skipSplash: (page: Page, menu: SeededMenu) => Promise<void>;
};

export const SPLASH_STORAGE_PREFIX = 'fv-splash:';
export const CURRENCY_STORAGE_PREFIX = 'fv-currency:';

export const test = base.extend<MenuTestFixtures, MenuWorkerFixtures>({
  menus: [
    async ({}, use, workerInfo) => {
      const menus = await seedMenus(workerInfo.parallelIndex);
      await use(menus);
      await deleteMenus(workerInfo.parallelIndex);
      await closeE2ePool();
    },
    { scope: 'worker' },
  ],

  menuUrl: async ({}, use) => {
    await use((menu, query = '') => `${getRuntime().webUrl}/menu/${menu.slug}${query}`);
  },

  skipSplash: async ({}, use) => {
    await use(async (page, menu) => {
      await page.addInitScript((storageKey) => {
        window.sessionStorage.setItem(storageKey, '1');
      }, `${SPLASH_STORAGE_PREFIX}${menu.slug}`);
    });
  },
});

export { expect };
