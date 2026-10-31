import { countProviderJobs, countRetriedSteps } from '../support/api-log';
import {
  AR_LIMIT,
  GLB_CONTENT_TYPE,
  MAX_MODEL_BYTES,
  PLATE_DIAMETER_CM,
  SCAN_PROCESSING_TIMEOUT_MS,
  USDZ_CONTENT_TYPE,
} from '../support/constants';
import { buildDishName, expect, test } from '../support/fixtures';
import { readPublicMenuDish, setArAccess } from '../support/flavorview-api';
import { fetchServedFile, isGlb, readFirstZipEntryDataOffset, readFirstZipEntryName } from '../support/model-files';
import { sweepAllRings } from '../support/orientation';
import {
  createModel,
  expectView,
  finishCapture,
  openCameraFromTips,
  openDish,
  readCameraTracks,
  readPhotoCount,
  scanCard,
  waitForCameraLive,
  waitForUploadsDone,
} from '../support/scan-page';

const USDZ_ROOT_LAYER = /\.usd[ac]?$/;
const USDZ_DATA_ALIGNMENT = 64;

test('root enables AR, the owner scans a dish end to end and applies the model', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  // Root enables AR with a limit of 2
  await setArAccess(tenantA.restaurantUuid, true, AR_LIMIT);
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Churrasco'));
  const page = await openOwnerPage(tenantA);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));

  await test.step('the owner sees the "Dale vida en 3D" card', async () => {
    await openDish(page, tenantA.categoryUuid, dishUuid);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'can_scan');
    await expect(scanCard(page)).toContainText('Te quedan 3 escaneos para este plato');
    await expect(scanCard(page)).toContainText(`0 de ${AR_LIMIT} platos en 3D`);
    await scanCard(page).getByRole('link', { name: 'Escanear plato' }).click();
  });

  await test.step('tips → camera', async () => {
    await expectView(page, 'prepare');
    await openCameraFromTips(page);
    await waitForCameraLive(page);
    expect(await readCameraTracks(page)).toEqual(expect.arrayContaining(['live']));
  });

  let capturedCount = 0;
  await test.step('three rings driven by orientation sweeps', async () => {
    await sweepAllRings(page);
    await expect(page.locator('[data-camera-finish]')).toHaveAttribute('data-ready', '');
    capturedCount = await readPhotoCount(page);
    expect(capturedCount).toBeGreaterThanOrEqual(20);
    await finishCapture(page);
    expect(await readCameraTracks(page)).toEqual([]);
  });

  let scanUuid = '';
  await test.step('review → diameter 27 → upload → processing', async () => {
    await expect(page.locator('[data-review-count]')).toContainText(String(capturedCount));
    await waitForUploadsDone(page);
    await createModel(page, PLATE_DIAMETER_CM);
    await expect(page.locator('[data-processing-stage]')).toHaveCount(5);
    const [scan] = await tenantA.api.listScans(dishUuid);
    scanUuid = scan.uuid;
    expect(scan.photosCount).toBe(capturedCount);
    expect(scan.plateDiameterCm).toBe(PLATE_DIAMETER_CM);
    expect(await tenantA.api.getArQuota()).toMatchObject({ used: 1, limit: AR_LIMIT });
  });

  await test.step('result: the model viewer loads the .glb', async () => {
    await expectView(page, 'result', SCAN_PROCESSING_TIMEOUT_MS);
    await expect(page.locator('[data-result-loading]')).toBeHidden({ timeout: 60_000 });
    await expect(page.locator('[data-result-error]')).toBeHidden();
    await expect.poll(() => page.locator('[data-result-viewer]').evaluate((viewer) => (viewer as HTMLElement & { loaded: boolean }).loaded)).toBe(true);
    await expect(page.locator('[data-result-viewer]')).toHaveAttribute('ios-src', /\.usdz$/);
  });

  const scan = await tenantA.api.getScan(scanUuid);
  await test.step('one provider job, even with the retried download', async () => {
    expect(scan.status).toBe('READY');
    expect(countProviderJobs(scanUuid)).toBe(1);
    expect(countRetriedSteps(scanUuid, 'optimizing')).toBeGreaterThanOrEqual(1);
  });

  await test.step('the served .glb and .usdz are AR-ready', async () => {
    const glb = await fetchServedFile(scan.glbUrl ?? '');
    expect(glb.status).toBe(200);
    expect(glb.contentType).toBe(GLB_CONTENT_TYPE);
    expect(isGlb(glb.bytes)).toBe(true);
    expect(glb.bytes.length).toBeLessThanOrEqual(MAX_MODEL_BYTES);
    expect(glb.bytes.length).toBe(scan.sizeBytes);
    const usdz = await fetchServedFile(scan.usdzUrl ?? '');
    expect(usdz.status).toBe(200);
    expect(usdz.contentType).toBe(USDZ_CONTENT_TYPE);
    expect(usdz.bytes.length).toBeLessThanOrEqual(MAX_MODEL_BYTES);
    expect(readFirstZipEntryName(usdz.bytes)).toMatch(USDZ_ROOT_LAYER);
    expect(readFirstZipEntryDataOffset(usdz.bytes) % USDZ_DATA_ALIGNMENT).toBe(0);
  });

  await test.step('"Usar en el menú" sets the dish model', async () => {
    await Promise.all([page.waitForURL((url) => url.pathname === '/menu'), page.locator('[data-result-apply]').click()]);
    await expect(scanCard(page)).toBeVisible();
    await expect(scanCard(page)).toContainText('Te quedan 2 escaneos para este plato');
    const dish = await tenantA.api.getDish(dishUuid);
    expect(dish.modelGlbUrl).toBe(scan.glbUrl);
    expect(dish.modelUsdzUrl).toBe(scan.usdzUrl);
    expect((await tenantA.api.getScan(scanUuid)).status).toBe('APPLIED');
  });

  await test.step('the public menu returns the model URLs', async () => {
    const publicDish = await readPublicMenuDish(tenantA.slug, dishUuid);
    expect(publicDish).toMatchObject({ modelGlbUrl: scan.glbUrl, modelUsdzUrl: scan.usdzUrl });
  });

  expect(pageErrors).toEqual([]);
});
