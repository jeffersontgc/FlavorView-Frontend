import { createHmac } from 'node:crypto';
import type { Locator, Page, Response } from '@playwright/test';
import { readInternalSecret } from '../support/web-be-env';
import { getRuntime } from '../support/runtime';
import { PHOTO_DISH_SLUG } from './support/menu-data';
import { IMAGE_ENDPOINT_PATH, getDishRow, getSheet, openDishByTap } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Menu photos: the owners' phone photos (2.7 MB, 4032 × 3024 here) are never sent as they are. The page asks the image
// endpoint for AVIF/WebP at the widths it needs (srcset/sizes, declared width/height, lazy below the fold), the
// endpoint only serves URLs the page signed, and a photo it cannot process falls back to the original URL.

const COVER_WIDTHS = ['400w', '640w', '828w', '1080w', '1280w'];
const THUMBNAIL_WIDTHS = ['96w', '192w', '288w'];
const SHEET_WIDTHS = ['360w', '540w', '724w', '1080w'];
const MODERN_IMAGE_TYPE = /^image\/(avif|webp)$/;
// Budgets per image, against 2.7 MB originals
const MAX_COVER_BYTES = 300 * 1024;
const MAX_THUMBNAIL_BYTES = 60 * 1024;
const MAX_SHEET_PHOTO_BYTES = 300 * 1024;
const PHOTO_DISH = 'Pollo asado';
const FORBIDDEN_STATUS = 403;
const REDIRECT_STATUS = 302;
// Same derivation as the web app (lib/menu/images/image-env.ts, image-signature.ts), to build URLs it would sign
const SIGNING_KEY_LABEL = 'flavorview-menu-image-urls';
const SIGNATURE_BYTES = 16;

type ImageResponse = { href: string; contentType: string; bytes: number };

const readSrcsetDescriptors = (srcset: string | null): string[] =>
  (srcset ?? '').split(',').map((candidate) => candidate.trim().split(/\s+/)[1] ?? '');

const recordImageResponses = (page: Page): ImageResponse[] => {
  const responses: ImageResponse[] = [];
  page.on('response', (response: Response) => {
    const url = new URL(response.url());
    if (url.pathname !== IMAGE_ENDPOINT_PATH || response.status() !== 200) return;
    void response.body().then((body) =>
      responses.push({ href: url.searchParams.get('href') ?? '', contentType: response.headers()['content-type'] ?? '', bytes: body.length }),
    );
  });
  return responses;
};

const expectResponsiveImage = async (image: Locator, widths: string[], sizes: string, size: { width: string; height: string }): Promise<void> => {
  expect(readSrcsetDescriptors(await image.getAttribute('srcset'))).toEqual(widths);
  await expect(image).toHaveAttribute('src', new RegExp(`^${IMAGE_ENDPOINT_PATH}\\?href=`));
  await expect(image).toHaveAttribute('sizes', sizes);
  await expect(image).toHaveAttribute('width', size.width);
  await expect(image).toHaveAttribute('height', size.height);
  const avifSource = image.locator('xpath=preceding-sibling::source[@type="image/avif"]');
  expect(readSrcsetDescriptors(await avifSource.getAttribute('srcset'))).toEqual(widths);
};

const signImageQuery = (query: string): string => {
  const key = createHmac('sha256', readInternalSecret()).update(SIGNING_KEY_LABEL).digest();
  const signature = createHmac('sha256', key).update(query).digest().subarray(0, SIGNATURE_BYTES).toString('base64url');
  return `${getRuntime().webUrl}${IMAGE_ENDPOINT_PATH}?${query}&s=${signature}`;
};

const buildImageQuery = (href: string): string => `href=${encodeURIComponent(href)}&w=96&h=96&f=webp&fit=cover`;

test.describe('menu images', () => {
  test.beforeEach(async ({ page, menus, skipSplash }) => {
    await skipSplash(page, menus.carta);
  });

  test('the cover, the dish rows and the sheet get resized AVIF/WebP, never the original upload', async ({ page, menus, menuUrl }) => {
    const responses = recordImageResponses(page);
    const originalRequests: string[] = [];
    page.on('request', (request) => {
      if (/\/files\/.+\/(cover|photo)\.jpg$/.test(new URL(request.url()).pathname)) originalRequests.push(request.url());
    });
    await page.goto(menuUrl(menus.carta));

    const cover = page.locator('header img').first();
    await expectResponsiveImage(cover, COVER_WIDTHS, '(min-width: 576px) 576px, 100vw', { width: '860', height: '440' });
    await expect(cover).toHaveAttribute('fetchpriority', 'high');
    expect(await cover.getAttribute('loading')).toBeNull();

    const thumbnail = getDishRow(page, 'Vigorón').locator('img');
    await expectResponsiveImage(thumbnail, THUMBNAIL_WIDTHS, '92px', { width: '92', height: '92' });
    await expect(thumbnail).toHaveAttribute('loading', 'lazy');
    await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

    await openDishByTap(page, PHOTO_DISH);
    const sheetPhoto = getSheet(page).getByRole('img', { name: `${PHOTO_DISH} – ${menus.carta.name}` });
    await expectResponsiveImage(sheetPhoto, SHEET_WIDTHS, '(min-width: 576px) 528px, calc(100vw - 48px)', { width: '724', height: '543' });
    await expect(sheetPhoto).toHaveAttribute('loading', 'lazy');
    await expect.poll(() => sheetPhoto.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await expect(page).toHaveURL(new RegExp(`plato=${PHOTO_DISH_SLUG}`));

    await expect.poll(() => responses.some(({ href }) => href.endsWith('/cover.jpg'))).toBe(true);
    for (const { href, contentType, bytes } of responses) {
      expect(contentType, href).toMatch(MODERN_IMAGE_TYPE);
      if (href.endsWith('/cover.jpg')) expect(bytes).toBeLessThan(MAX_COVER_BYTES);
    }
    const photoResponses = responses.filter(({ href }) => href.endsWith('/photo.jpg'));
    expect(photoResponses.length).toBeGreaterThan(0);
    // A thumbnail is tiny; the sheet photo is the only large one
    expect(Math.min(...photoResponses.map(({ bytes }) => bytes))).toBeLessThan(MAX_THUMBNAIL_BYTES);
    expect(Math.max(...photoResponses.map(({ bytes }) => bytes))).toBeLessThan(MAX_SHEET_PHOTO_BYTES);
    expect(originalRequests).toEqual([]);
  });

  test('the image endpoint only serves URLs a menu page signed', async ({ page, request, menus, menuUrl }) => {
    await page.goto(menuUrl(menus.carta));
    const signedSrc = (await getDishRow(page, 'Vigorón').locator('img').getAttribute('src')) ?? '';
    const signedUrl = new URL(signedSrc, getRuntime().webUrl);
    expect((await request.get(signedUrl.toString())).status()).toBe(200);

    const unsigned = new URL(signedUrl);
    unsigned.searchParams.delete('s');
    const tampered = new URL(signedUrl.toString().replace('w=92', 'w=4000'));
    expect((await request.get(unsigned.toString())).status()).toBe(FORBIDDEN_STATUS);
    expect((await request.get(tampered.toString())).status()).toBe(FORBIDDEN_STATUS);
  });

  test('an image the endpoint cannot use falls back to the original URL', async ({ request, menus }) => {
    const storageFolder = (menus.carta.coverUrl ?? '').replace(/\/cover\.jpg$/, '');
    const fallbackSources = [
      // Not an image (a 3D model of the storage)
      `${storageFolder}/plate.usdz`,
      // Gone from the storage
      `${storageFolder}/missing.jpg`,
      // An internal address: never downloaded by the server
      'https://127.0.0.1/admin/photo.jpg',
      'https://169.254.169.254/latest/meta-data/photo.jpg',
    ];
    for (const src of fallbackSources) {
      const response = await request.get(signImageQuery(buildImageQuery(src)), { maxRedirects: 0 });
      expect(response.status(), src).toBe(REDIRECT_STATUS);
      expect(response.headers().location, src).toBe(src);
    }
  });
});
