import { MIN_SCAN_PHOTOS, PLATE_DIAMETER_CM } from '../support/constants';
import { buildDishName, expect, test } from '../support/fixtures';
import {
  buildAdminUrl,
  buildScanPath,
  createModel,
  expectView,
  finishCapture,
  openCameraFromTips,
  readPhotoCount,
  waitForCameraLive,
  waitForUploadsDone,
} from '../support/scan-page';

// Review focus 5: a missing or unreliable sensor. The capture falls back to counting photos and still completes

const FALLBACK_NOTICE = 'Tu teléfono no mide bien la vuelta. Seguimos contando fotos: camina despacio alrededor del plato.';
const SENSOR_DENIED_NOTICE = 'Sin acceso al movimiento del teléfono: contaremos las fotos en lugar de medir la vuelta.';
// Photo-count mode: 24 + 24 + 16 photos, one every 1.2 s
const PHOTO_COUNT_TARGET = 64;
const PHOTO_COUNT_CAPTURE_TIMEOUT_MS = 150_000;

const noticeText = (page: import('@playwright/test').Page) => page.locator('[data-camera-notice]:visible [data-camera-notice-text]');

test('no orientation events: photo-count mode completes the scan', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Vigorón'));
  const page = await openOwnerPage(tenantA);
  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await openCameraFromTips(page);
  await waitForCameraLive(page);

  // The phone never reports its orientation (no gyroscope): after 1.5 s the capture counts photos instead
  await expect(noticeText(page)).toHaveText(FALLBACK_NOTICE);
  await expect(page.locator('[data-camera-finish]')).toHaveAttribute('data-ready', '', { timeout: PHOTO_COUNT_CAPTURE_TIMEOUT_MS });
  const capturedCount = await readPhotoCount(page);
  expect(capturedCount).toBeGreaterThanOrEqual(PHOTO_COUNT_TARGET);

  await finishCapture(page);
  await waitForUploadsDone(page);
  await createModel(page, PLATE_DIAMETER_CM);
  const [scan] = await tenantA.api.listScans(dishUuid);
  expect(scan.photosCount).toBe(capturedCount);
  expect(['QUEUED', 'PROCESSING']).toContain(scan.status);
});

test('a refused motion permission (iPhone) keeps capturing by photo count', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Indio viejo'));
  const page = await openOwnerPage(tenantA);
  await page.addInitScript(() => {
    (DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => Promise.resolve('denied');
  });
  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await openCameraFromTips(page);
  await waitForCameraLive(page);

  await expect(noticeText(page)).toHaveText(SENSOR_DENIED_NOTICE);
  await expect.poll(() => readPhotoCount(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  await page.locator('[data-camera-help]').click();
  await expect(page.locator('[data-help-sensor]')).toBeVisible();
  await page.locator('[data-camera-help-close]').click();

  // The photos were stored and uploaded like any others
  await expect.poll(async () => (await tenantA.api.listScans(dishUuid))[0]?.photosCount ?? 0, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
});

test('a jittery compass switches to photo-count mode and keeps capturing', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Nacatamal'));
  const page = await openOwnerPage(tenantA);
  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await openCameraFromTips(page);
  await waitForCameraLive(page);

  // A cheap compass: the heading jumps 40° back and forth several times a second
  await page.evaluate(async () => {
    for (let reading = 0; reading < 12; reading++) {
      const alpha = reading % 2 === 0 ? 0 : 40;
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta: 75, gamma: 0, absolute: false }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  });
  await expect(noticeText(page)).toHaveText(FALLBACK_NOTICE);
  await expect.poll(() => readPhotoCount(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(MIN_SCAN_PHOTOS / 5);
  await expectView(page, 'camera');
});
