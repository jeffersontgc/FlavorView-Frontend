import type { Locator, Page } from '@playwright/test';
import { buildDishName, expect, test } from '../support/fixtures';
import { cropAndUse, fetchStoredImage, makeLandscapePhoto } from '../support/image-upload';
import { getRuntime } from '../support/runtime';
import { buildAdminUrl, buildDishPath } from '../support/scan-page';

// The owner uploads dish photos (a big landscape photo from the gallery, and one taken with the in-app camera,
// retaken once), crops them and saves: each stored file is a 1600 × 1200 WebP and the public menu shows it.
// The logo comes out at exactly 1024 × 1024

const STORED_IMAGE_PATTERN = /\/files\/restaurants\/[0-9a-f-]{36}\/(dish|logo)\/[0-9a-f-]{36}\.webp$/;
const UPLOAD_TIMEOUT_MS = 30_000;

const getGallery = (page: Page) => page.locator('fieldset[data-dish-photos]');
// The upload field of each visible photo row
const getPhotoRows = (page: Page) => getGallery(page).locator('li[data-photo-row]:not([hidden]) [data-image-upload]');
const readUrlValue = (field: Locator) => field.locator('input[data-upload-url]').inputValue();

const waitForUploadedUrl = async (field: Locator): Promise<string> => {
  await expect(field.locator('input[data-upload-url]')).toHaveValue(STORED_IMAGE_PATTERN, { timeout: UPLOAD_TIMEOUT_MS });
  await expect(field).toHaveAttribute('data-state', 'filled');
  return readUrlValue(field);
};

test('the owner uploads dish photos (gallery and camera) and a logo, each stored at its exact size', { tag: '@desktop' }, async ({ tenantA, openOwnerPage }) => {
  const dishName = buildDishName('Vigorón');
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, dishName);
  const page = await openOwnerPage(tenantA);
  await page.goto(buildAdminUrl(buildDishPath(tenantA.categoryUuid, dishUuid)));
  const firstRow = getPhotoRows(page).nth(0);

  const fromGalleryUrl = await test.step('a big landscape photo from the gallery: crop and upload', async () => {
    const photo = await makeLandscapePhoto(page);
    await expect(firstRow.getByRole('button', { name: /Arrastra una foto o elige una/ })).toBeVisible();
    await firstRow.locator('input[data-upload-file-js]').setInputFiles({ name: 'plato.jpg', mimeType: 'image/jpeg', buffer: photo });
    await cropAndUse(page);
    return waitForUploadedUrl(firstRow);
  });

  const fromCameraUrl = await test.step('a photo from the in-app camera: capture, retake, use, crop and upload', async () => {
    // "Agregar foto" opens the picker of the new row; the camera is the other way in
    const chooser = page.waitForEvent('filechooser');
    await getGallery(page).getByRole('button', { name: 'Agregar foto' }).click();
    await chooser;
    const secondRow = getPhotoRows(page).nth(1);
    await secondRow.getByRole('button', { name: 'Tomar foto' }).click();
    const camera = page.locator('dialog[data-camera-dialog]');
    const shutter = camera.getByRole('button', { name: 'Tomar foto' });
    await expect(shutter).toBeVisible();
    await expect(camera.locator('video')).toHaveJSProperty('paused', false);
    await shutter.click();
    await expect(camera.getByRole('button', { name: 'Intentar de nuevo' })).toBeVisible();
    // Reviewing stops the camera
    await expect.poll(() => camera.locator('video').evaluate((video: HTMLVideoElement) => video.srcObject === null)).toBe(true);
    await camera.getByRole('button', { name: 'Intentar de nuevo' }).click();
    await expect(shutter).toBeVisible();
    await shutter.click();
    await camera.getByRole('button', { name: 'Usar foto' }).click();
    await cropAndUse(page);
    return waitForUploadedUrl(secondRow);
  });

  await test.step('save: the API keeps both URLs, each file is a 1600 × 1200 WebP', async () => {
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect.poll(async () => (await tenantA.api.getDishPhotos(dishUuid)).imageUrls).toEqual([fromGalleryUrl, fromCameraUrl]);
    for (const url of [fromGalleryUrl, fromCameraUrl]) {
      expect(await fetchStoredImage(url)).toEqual({ contentType: 'image/webp', size: { width: 1600, height: 1200 } });
    }
  });

  await test.step('the public menu shows the uploaded photo', async () => {
    const menuPage = await page.context().newPage();
    await menuPage.goto(new URL(`/menu/${tenantA.slug}`, getRuntime().webUrl).href);
    const fileName = fromGalleryUrl.split('/').at(-1) ?? '';
    await expect(menuPage.locator(`img[src*="${fileName}"]`).first()).toBeAttached();
    await menuPage.close();
  });

  await test.step('a logo comes out at exactly 1024 × 1024', async () => {
    await page.goto(buildAdminUrl('/qr'));
    const logoField = page.locator('[data-image-upload]').filter({ has: page.locator('input[name="logoUrl"]') });
    await logoField.locator('input[data-upload-file-js]').setInputFiles({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer: await makeLandscapePhoto(page, { width: 2400, height: 1600 }) });
    await cropAndUse(page);
    const logoUrl = await waitForUploadedUrl(logoField);
    expect(await fetchStoredImage(logoUrl)).toEqual({ contentType: 'image/webp', size: { width: 1024, height: 1024 } });
  });
});
