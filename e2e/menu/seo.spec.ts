import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { getRuntime } from '../support/runtime';
import { EMPTY_CATEGORY_NAME, MODEL_DISH_SLUG, SEED_RESTAURANTS } from './support/menu-data';
import { expect, test } from './support/menu-test';

// Search engines and link previews read the server HTML only: every check here runs without JavaScript, as a
// WhatsApp / Facebook crawler, then fetches the share images, the sitemap, robots.txt and the manifest like they do.

const CRAWLER_USER_AGENTS = ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'WhatsApp/2.23.20.0'] as const;
const MENU_TITLE = 'Menú de La Casona en Granada · Precios y fotos';
const MODEL_DISH = 'Churrasco con chimichurri';
const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };
// WhatsApp drops larger preview images
const MAX_SHARE_IMAGE_BYTES = 300 * 1024;
const DESCRIPTION_LENGTH = { min: 140, max: 160 };
const SHARE_CARD_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';
const CARTA = SEED_RESTAURANTS.find((restaurant) => restaurant.key === 'carta');
const VISIBLE_SECTIONS = CARTA?.categories.filter((category) => category.dishes.length > 0) ?? [];
const VISIBLE_DISH_COUNT = VISIBLE_SECTIONS.reduce((count, category) => count + category.dishes.length, 0);

test.use({ javaScriptEnabled: false, userAgent: CRAWLER_USER_AGENTS[0] });

const readMeta = (page: Page, key: string): Promise<string | null> =>
  page.locator(`head meta[property="${key}"], head meta[name="${key}"]`).first().getAttribute('content');

const readCanonical = (page: Page): Promise<string | null> => page.locator('head link[rel="canonical"]').getAttribute('href');

type JsonLdNode = { [key: string]: unknown };

const collectTypes = (value: unknown, types: string[] = []): string[] => {
  if (Array.isArray(value)) value.forEach((item) => collectTypes(item, types));
  else if (value && typeof value === 'object') {
    const node = value as JsonLdNode;
    if (typeof node['@type'] === 'string') types.push(node['@type']);
    Object.values(node).forEach((child) => collectTypes(child, types));
  }
  return types;
};

const readStructuredData = async (page: Page): Promise<JsonLdNode> => {
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  return JSON.parse((await scripts.textContent()) ?? '') as JsonLdNode;
};

test.describe('search and link previews', () => {
  for (const userAgent of CRAWLER_USER_AGENTS) {
    test(`the menu HTML carries every preview tag for ${userAgent.split('/')[0]}`, async ({ playwright, menus }) => {
      const { webUrl } = getRuntime();
      const crawler = await playwright.request.newContext({ userAgent });
      const response = await crawler.get(`${webUrl}/menu/${menus.carta.slug}`);
      expect(response.status()).toBe(200);
      const html = await response.text();
      await crawler.dispose();

      // Before any script and before the menu: in the first part of the <head>
      const headStart = html.slice(0, html.indexOf('<script'));
      for (const tag of ['og:title', 'og:description', 'og:image', 'og:image:width', 'og:image:height', 'og:url', 'twitter:card']) {
        expect(headStart, tag).toContain(`"${tag}"`);
      }
      expect(headStart).toContain(`<title>${MENU_TITLE}</title>`);
      expect(headStart).toContain(`<link rel="canonical" href="${webUrl}/menu/${menus.carta.slug}">`);
    });
  }

  test('the menu page has its title, description, canonical, Open Graph and Twitter tags', async ({ page, menus, menuUrl }) => {
    const { webUrl } = getRuntime();
    const canonical = `${webUrl}/menu/${menus.carta.slug}`;
    await page.goto(menuUrl(menus.carta));

    await expect(page).toHaveTitle(MENU_TITLE);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    const description = (await readMeta(page, 'description')) ?? '';
    expect(description.startsWith('Menú de La Casona en Granada: Entradas, Platos fuertes y Bebidas.')).toBe(true);
    expect(description).toContain('desde C$ 50');
    expect(description).toContain('Míralo en 3D.');
    expect(Array.from(description).length).toBeGreaterThanOrEqual(DESCRIPTION_LENGTH.min);
    expect(Array.from(description).length).toBeLessThanOrEqual(DESCRIPTION_LENGTH.max);
    expect(await readCanonical(page)).toBe(canonical);
    expect(await readMeta(page, 'robots')).toBe('index, follow, max-image-preview:large');
    expect(await readMeta(page, 'theme-color')).toBe('#B4441F');

    expect(await readMeta(page, 'og:type')).toBe('website');
    expect(await readMeta(page, 'og:site_name')).toBe('FlavorView');
    expect(await readMeta(page, 'og:locale')).toBe('es_NI');
    expect(await readMeta(page, 'og:title')).toBe(MENU_TITLE);
    expect(await readMeta(page, 'og:description')).toBe(description);
    expect(await readMeta(page, 'og:url')).toBe(canonical);
    expect(await readMeta(page, 'og:image')).toMatch(new RegExp(`^${webUrl}/og/menu/${menus.carta.slug}\\.jpg\\?v=1-[0-9a-z]+$`));
    expect(await readMeta(page, 'og:image:type')).toBe('image/jpeg');
    expect(await readMeta(page, 'og:image:width')).toBe('1200');
    expect(await readMeta(page, 'og:image:height')).toBe('630');
    expect(await readMeta(page, 'og:image:alt')).toBe('Menú de La Casona en Granada');

    expect(await readMeta(page, 'twitter:card')).toBe('summary_large_image');
    expect(await readMeta(page, 'twitter:image')).toBe(await readMeta(page, 'og:image'));
    expect(await readMeta(page, 'twitter:title')).toBe(MENU_TITLE);
    await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute('href', `/menu/${menus.carta.slug}/manifest.webmanifest`);
    await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveAttribute('href', /^\/_image\?.*f=png/);
  });

  test('a shared dish link previews and canonicalizes to that dish', async ({ page, menus, menuUrl }) => {
    const { webUrl } = getRuntime();
    const dishUrl = `${webUrl}/menu/${menus.carta.slug}?plato=${MODEL_DISH_SLUG}`;
    await page.goto(menuUrl(menus.carta, `?plato=${MODEL_DISH_SLUG}&utm_source=whatsapp`));

    const title = `${MODEL_DISH} · ${menus.carta.name}`;
    await expect(page).toHaveTitle(title);
    expect(await readCanonical(page)).toBe(dishUrl);
    expect(await readMeta(page, 'og:url')).toBe(dishUrl);
    expect(await readMeta(page, 'og:title')).toBe(title);
    const description = (await readMeta(page, 'og:description')) ?? '';
    expect(description.startsWith('Corte de res a la parrilla, chimichurri de la casa y gallo pinto. C$ 480 en La Casona, Granada.')).toBe(true);
    expect(Array.from(description).length).toBeLessThanOrEqual(DESCRIPTION_LENGTH.max);
    expect(await readMeta(page, 'og:image')).toMatch(new RegExp(`^${webUrl}/og/menu/${menus.carta.slug}/${MODEL_DISH_SLUG}\\.jpg\\?v=`));
    expect(await readMeta(page, 'og:image:alt')).toBe(`${MODEL_DISH} – ${menus.carta.name}`);
  });

  test('the JSON-LD parses and describes the restaurant, its menu and the breadcrumbs', async ({ page, menus, menuUrl }) => {
    const { webUrl } = getRuntime();
    await page.goto(menuUrl(menus.carta));
    const data = await readStructuredData(page);
    const types = collectTypes(data);

    for (const type of ['Restaurant', 'PostalAddress', 'Menu', 'MenuSection', 'MenuItem', 'Offer', 'BreadcrumbList', 'ListItem', '3DModel']) {
      expect(types, type).toContain(type);
    }
    expect(types.filter((type) => type === 'MenuSection')).toHaveLength(VISIBLE_SECTIONS.length);
    expect(types.filter((type) => type === 'MenuItem')).toHaveLength(VISIBLE_DISH_COUNT);
    const [restaurant] = data['@graph'] as JsonLdNode[];
    expect(restaurant).toMatchObject({
      name: menus.carta.name,
      url: `${webUrl}/menu/${menus.carta.slug}`,
      address: { addressLocality: 'Granada', addressCountry: 'NI' },
      priceRange: 'C$ 50 – C$ 480',
    });
    const serialized = JSON.stringify(data);
    expect(serialized).toContain('"availability":"https://schema.org/OutOfStock"');
    expect(serialized).not.toContain(EMPTY_CATEGORY_NAME);
  });

  test('the share images are 1200×630 JPEGs under 300 KB, versioned and cacheable', async ({ page, request, menus, menuUrl }) => {
    for (const query of ['', `?plato=${MODEL_DISH_SLUG}`]) {
      await page.goto(menuUrl(menus.carta, query));
      const imageUrl = (await readMeta(page, 'og:image')) ?? '';
      const response = await request.get(imageUrl);

      expect(response.status(), imageUrl).toBe(200);
      expect(response.headers()['content-type']).toBe('image/jpeg');
      expect(response.headers()['cache-control']).toBe(SHARE_CARD_CACHE_CONTROL);
      const bytes = await response.body();
      expect(bytes.length).toBeLessThan(MAX_SHARE_IMAGE_BYTES);
      const metadata = await sharp(bytes).metadata();
      expect({ format: metadata.format, width: metadata.width, height: metadata.height }).toEqual({ format: 'jpeg', ...SHARE_IMAGE_SIZE });
    }
  });

  test('a restaurant without photos still gets a share card', async ({ request, menus }) => {
    const response = await request.get(`${getRuntime().webUrl}/og/menu/${menus.bare.slug}.jpg`);

    expect(response.status()).toBe(200);
    expect((await sharp(await response.body()).metadata()).width).toBe(SHARE_IMAGE_SIZE.width);
  });

  test('the page structure: one h1, an h2 per category, an h3 per dish, landmarks and descriptive alt text', async ({ page, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));

    await expect(page.getByRole('heading', { level: 1 })).toHaveText([menus.carta.name]);
    await expect(page.locator('main h2')).toHaveText(VISIBLE_SECTIONS.map((category) => category.name));
    await expect(page.locator('main h3')).toHaveCount(VISIBLE_DISH_COUNT);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Categorías del menú' })).toBeVisible();
    await expect(page.getByRole('img', { name: `Vigorón – ${menus.carta.name}` })).toHaveCount(1);
    // Prices are text in the HTML, and the splash never hides the menu from a crawler
    await expect(page.locator('main').getByText('C$ 480', { exact: true }).first()).toBeVisible();
    await expect(page.locator('.splash')).toBeHidden();
  });

  test('sitemap.xml lists the served menus with their date and cover, never an inactive one', async ({ request, menus }) => {
    const { webUrl } = getRuntime();
    const response = await request.get(`${webUrl}/sitemap.xml`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/xml');
    const xml = await response.text();

    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    const cartaEntry = xml.match(new RegExp(`<url>\\s*<loc>${webUrl}/menu/${menus.carta.slug}</loc>[\\s\\S]*?</url>`))?.[0] ?? '';
    expect(cartaEntry).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}T[\d:.]+Z<\/lastmod>/);
    expect(cartaEntry).toContain(`<image:loc>${menus.carta.coverUrl}</image:loc>`);
    const bareEntry = xml.match(new RegExp(`<url>\\s*<loc>${webUrl}/menu/${menus.bare.slug}</loc>[\\s\\S]*?</url>`))?.[0] ?? '';
    expect(bareEntry).toContain('<lastmod>');
    expect(bareEntry).not.toContain('<image:image>');
    expect(xml).not.toContain(menus.inactive.slug);
  });

  test('robots.txt opens the menus, closes the resizer and the share images, and names the sitemap', async ({ request }) => {
    const { webUrl } = getRuntime();
    const response = await request.get(`${webUrl}/robots.txt`);
    expect(response.status()).toBe(200);
    const robots = await response.text();

    expect(robots).toContain('User-agent: *\nAllow: /menu/\nDisallow: /_image\nDisallow: /og/');
    expect(robots).toContain(`Sitemap: ${webUrl}/sitemap.xml`);
  });

  test('the manifest opens this menu in its colors', async ({ request, menus }) => {
    const response = await request.get(`${getRuntime().webUrl}/menu/${menus.carta.slug}/manifest.webmanifest`);
    expect(response.headers()['content-type']).toContain('application/manifest+json');

    expect(await response.json()).toMatchObject({
      name: `${menus.carta.name} · Menú`,
      start_url: `/menu/${menus.carta.slug}`,
      theme_color: '#B4441F',
      icons: [{ sizes: '192x192', type: 'image/png' }, { sizes: '512x512', type: 'image/png' }],
    });
  });

  test('status pages are noindex, with no canonical, share image or JSON-LD', async ({ page, request, menus }) => {
    const { webUrl } = getRuntime();
    for (const [path, status] of [['/menu/e2e-no-existe-este-menu', 404], [`/menu/${menus.inactive.slug}`, 404]] as const) {
      const response = await page.goto(`${webUrl}${path}`);
      expect(response?.status()).toBe(status);
      expect(await readMeta(page, 'robots')).toBe('noindex');
      await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
      await expect(page.locator('head meta[property="og:image"]')).toHaveCount(0);
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    }
    expect((await request.get(`${webUrl}/og/menu/e2e-no-existe-este-menu.jpg`)).status()).toBe(404);
  });
});
