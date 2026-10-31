import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, devices, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test';
import { AR_LIMIT, E2E_EMAIL_DOMAIN, E2E_PREFIX, OWNER_PASSWORD } from './constants';
import { createOwnerApi, createRestaurantWithOwner, setArAccess, type OwnerApi } from './flavorview-api';
import { AUTH_DIR } from './paths';
import { getRuntime } from './runtime';
import { readRootCredentials } from './web-be-env';

// Test data and signed-in browsers.
// - Each worker owns two restaurants (A and B), each with its owner and a category. They are created once per
//   worker and every test starts from a clean slate: no dishes, AR active, limit 2.
// - Sessions are created once per worker (admin login per owner, console login for root) and reused through
//   storageState. After each test the possibly refreshed cookies are saved back, so a rotated refresh token is
//   never replayed; a session older than SESSION_MAX_AGE_MS is renewed before the access token expires.

export type DeviceName = 'Pixel 7' | 'iPhone 14' | 'Desktop Chrome';

export type Tenant = {
  key: string;
  restaurantUuid: string;
  name: string;
  slug: string;
  ownerEmail: string;
  categoryUuid: string;
  api: OwnerApi;
};

type SavedSession = { path: string; createdAtMs: number };

type SessionStore = {
  ownerSession: (tenant: Tenant) => Promise<string>;
  rootConsoleSession: () => Promise<string>;
};

type WorkerFixtures = {
  deviceName: DeviceName;
  tenantPool: { get: (key: string) => Promise<Tenant> };
  sessions: SessionStore;
};

// `browser`: another browser than the worker one (e.g. launched without the auto-accepted camera prompt)
type ContextOverrides = BrowserContextOptions & { device?: DeviceName; browser?: Browser };

type TestFixtures = {
  tenantA: Tenant;
  tenantB: Tenant;
  // A signed-in owner tab on the project's device (or `device`), camera and motion sensors allowed by default
  openOwnerPage: (tenant: Tenant, overrides?: ContextOverrides) => Promise<Page>;
  openRootConsolePage: () => Promise<Page>;
};

const SENSOR_PERMISSIONS = ['camera', 'accelerometer', 'gyroscope', 'magnetometer'];
const SESSION_MAX_AGE_MS = 10 * 60 * 1000;
const LOGIN_TIMEOUT_MS = 30_000;

export const buildContextOptions = (device: DeviceName, overrides: BrowserContextOptions = {}): BrowserContextOptions => {
  const { defaultBrowserType: _browserType, ...descriptor } = devices[device];
  return { ...descriptor, permissions: SENSOR_PERMISSIONS, locale: 'es-NI', ...overrides };
};

const createTenant = async (key: string, workerIndex: number): Promise<Tenant> => {
  const { runId } = getRuntime();
  const stamp = `${runId}-w${workerIndex}-${key}`;
  const name = `${E2E_PREFIX}${stamp}`;
  const ownerEmail = `${E2E_PREFIX}${stamp}@${E2E_EMAIL_DOMAIN}`;
  const restaurantUuid = await createRestaurantWithOwner({
    name,
    ownerEmail,
    ownerPassword: OWNER_PASSWORD,
    arDishesActive: true,
    arDishesLimit: AR_LIMIT,
  });
  const api = createOwnerApi(ownerEmail, OWNER_PASSWORD);
  const categoryUuid = await api.createCategory('Platos fuertes');
  return { key, restaurantUuid, name, slug: await api.getSlug(), ownerEmail, categoryUuid, api };
};

// Clean slate: every dish of the tenant is deleted (which frees its 3D slot) and AR is back to active / 2
const resetTenant = async (tenant: Tenant): Promise<void> => {
  for (const dishUuid of await tenant.api.listDishUuids()) await tenant.api.removeDish(dishUuid);
  await setArAccess(tenant.restaurantUuid, true, AR_LIMIT);
};

const loginThroughForm = async (browser: Browser, url: string, email: string, password: string, statePath: string): Promise<void> => {
  const context = await browser.newContext(buildContextOptions('Desktop Chrome'));
  try {
    const page = await context.newPage();
    await page.goto(`${url}/login`);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await Promise.all([
      page.waitForURL((target) => !target.pathname.startsWith('/login'), { timeout: LOGIN_TIMEOUT_MS }),
      page.locator('button[type="submit"]').click(),
    ]);
    await context.storageState({ path: statePath });
  } finally {
    await context.close();
  }
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  deviceName: ['Pixel 7', { option: true, scope: 'worker' }],

  tenantPool: [
    async ({}, use, workerInfo) => {
      const tenants = new Map<string, Promise<Tenant>>();
      await use({
        get: (key) => {
          if (!tenants.has(key)) tenants.set(key, createTenant(key, workerInfo.workerIndex));
          return tenants.get(key) as Promise<Tenant>;
        },
      });
    },
    { scope: 'worker' },
  ],

  sessions: [
    async ({ browser }, use, workerInfo) => {
      const saved = new Map<string, SavedSession>();
      const ensure = async (key: string, login: (path: string) => Promise<void>): Promise<string> => {
        const current = saved.get(key);
        if (current && existsSync(current.path) && Date.now() - current.createdAtMs < SESSION_MAX_AGE_MS) return current.path;
        const path = join(AUTH_DIR, `${getRuntime().runId}-w${workerInfo.workerIndex}-${key}.json`);
        await login(path);
        saved.set(key, { path, createdAtMs: Date.now() });
        return path;
      };
      await use({
        ownerSession: (tenant) =>
          ensure(`owner-${tenant.key}`, (path) => loginThroughForm(browser, getRuntime().adminUrl, tenant.ownerEmail, OWNER_PASSWORD, path)),
        rootConsoleSession: () => {
          const { email, password } = readRootCredentials();
          return ensure('root', (path) => loginThroughForm(browser, getRuntime().consoleUrl, email, password, path));
        },
      });
    },
    { scope: 'worker' },
  ],

  tenantA: async ({ tenantPool }, use) => {
    const tenant = await tenantPool.get('a');
    await resetTenant(tenant);
    await use(tenant);
  },

  tenantB: async ({ tenantPool }, use) => {
    const tenant = await tenantPool.get('b');
    await resetTenant(tenant);
    await use(tenant);
  },

  openOwnerPage: async ({ browser, deviceName, sessions }, use) => {
    const opened: { context: BrowserContext; statePath: string }[] = [];
    await use(async (tenant, { device, browser: otherBrowser, ...overrides } = {}) => {
      const statePath = await sessions.ownerSession(tenant);
      const context = await (otherBrowser ?? browser).newContext(
        buildContextOptions(device ?? deviceName, { baseURL: getRuntime().adminUrl, storageState: statePath, ...overrides }),
      );
      opened.push({ context, statePath });
      return context.newPage();
    });
    // Keep the newest cookies (a refreshed access token rotates the refresh token)
    for (const { context, statePath } of opened) {
      await context.storageState({ path: statePath }).catch(() => undefined);
      await context.close().catch(() => undefined);
    }
  },

  openRootConsolePage: async ({ browser, sessions }, use) => {
    const opened: { context: BrowserContext; statePath: string }[] = [];
    await use(async () => {
      const statePath = await sessions.rootConsoleSession();
      const context = await browser.newContext(
        buildContextOptions('Desktop Chrome', { baseURL: getRuntime().consoleUrl, storageState: statePath }),
      );
      opened.push({ context, statePath });
      return context.newPage();
    });
    for (const { context, statePath } of opened) {
      await context.storageState({ path: statePath }).catch(() => undefined);
      await context.close().catch(() => undefined);
    }
  },
});

export { expect };

// Unique, readable dish names per test
export const buildDishName = (label: string): string => `${label} ${Math.random().toString(36).slice(2, 7)}`;
