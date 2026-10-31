import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page, Route } from '@playwright/test';
import { PLATE_DIAMETER_CM } from '../support/constants';
import { countScanPhotoRows, readScanRow } from '../support/database';
import { buildDishName, expect, test } from '../support/fixtures';
import { RING_BETA, sweepOrientation } from '../support/orientation';
import { getRuntime } from '../support/runtime';
import {
  buildAdminUrl,
  buildScanPath,
  countStoredPhotos,
  createModel,
  expectView,
  finishCapture,
  openCameraFromTips,
  readPhotoCount,
  waitForCameraLive,
  waitForUploadsDone,
} from '../support/scan-page';

// Review focus 1: a reload during the capture and another one in the middle of the upload. The photos survive in
// IndexedDB, the upload resumes, skips what the server already has and never duplicates a photo

const PHOTO_UPLOAD_ROUTE = '**/api/scans/*/photos';
const UPLOADS_LET_THROUGH = 6;

// Holds the BFF photo uploads so the reload lands while the queue still has work
type UploadGate = {
  isOpen: boolean;
  held: Route[];
  requests: number;
};

const installUploadGate = async (page: Page, gate: UploadGate): Promise<void> => {
  await page.route(PHOTO_UPLOAD_ROUTE, async (route: Route) => {
    gate.requests += 1;
    if (gate.isOpen) return route.continue();
    gate.held.push(route);
  });
};

const takeHeldUpload = async (gate: UploadGate): Promise<Route> => {
  await expect.poll(() => gate.held.length, { timeout: 30_000 }).toBeGreaterThan(0);
  return gate.held.shift() as Route;
};

// Lets `count` uploads reach the server one by one, and one more whose answer is lost on the way back (a dropped
// connection: the server stored the photo, the phone does not know it)
const letUploadsThrough = async (gate: UploadGate, count: number): Promise<void> => {
  for (let released = 0; released < count; released++) await (await takeHeldUpload(gate)).continue();
  const lostAnswer = await takeHeldUpload(gate);
  await lostAnswer.fetch();
  await lostAnswer.abort('connectionreset');
};

// A shot can still land just after the sweep stops (the last sector fills once a frame settles): the count is
// read only once it stopped moving and every photo shown is in IndexedDB
const SETTLE_MS = 2_000;
const SETTLE_POLL_MS = 250;
const SETTLE_TIMEOUT_MS = 30_000;

const waitForSettledPhotoCount = async (page: Page): Promise<number> => {
  let lastCount = -1;
  let stableSinceMs = 0;
  await expect
    .poll(
      async () => {
        const shownCount = await readPhotoCount(page);
        const storedCount = await countStoredPhotos(page);
        if (shownCount !== lastCount || storedCount !== shownCount) {
          lastCount = shownCount;
          stableSinceMs = Date.now();
          return false;
        }
        return Date.now() - stableSinceMs >= SETTLE_MS;
      },
      { timeout: SETTLE_TIMEOUT_MS, intervals: [SETTLE_POLL_MS] },
    )
    .toBe(true);
  return lastCount;
};

const countStoredPhotoFiles = (scanUuid: string): number => {
  try {
    return readdirSync(join(getRuntime().storageDir, 'scans', scanUuid, 'photos')).length;
  } catch {
    return 0;
  }
};

test('a reload mid-capture and mid-upload resumes without losing or duplicating photos', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Tres leches'));
  const page = await openOwnerPage(tenantA);
  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await openCameraFromTips(page);
  await waitForCameraLive(page);

  let photosBeforeCaptureReload = 0;
  await test.step('capture the low ring and part of the middle one', async () => {
    let alpha = (await sweepOrientation(page, { beta: RING_BETA.low, degrees: 500, untilRingDone: 'low' })).endAlpha;
    alpha = (await sweepOrientation(page, { beta: RING_BETA.mid, degrees: 120, startAlpha: alpha })).endAlpha;
    photosBeforeCaptureReload = await waitForSettledPhotoCount(page);
    expect(photosBeforeCaptureReload).toBeGreaterThan(20);
  });

  const [scan] = await tenantA.api.listScans(dishUuid);
  const gate: UploadGate = { isOpen: false, held: [], requests: 0 };

  await test.step('reload during the capture → resume with every photo', async () => {
    await page.reload();
    await expectView(page, 'resume');
    await expect(page.locator('[data-resume-message]')).toHaveText(
      `Tienes ${photosBeforeCaptureReload} fotos guardadas de este plato en el teléfono.`,
    );
    // From here every upload waits at the gate, so the queue still has work when the next reload comes
    await installUploadGate(page, gate);
    await page.locator('[data-resume-continue]').click();
    await expectView(page, 'camera');
    await waitForCameraLive(page);
    expect(await readPhotoCount(page)).toBe(photosBeforeCaptureReload);
  });

  let capturedCount = 0;
  await test.step('finish the remaining rings', async () => {
    const alpha = (await sweepOrientation(page, { beta: RING_BETA.mid, degrees: 500, untilRingDone: 'mid' })).endAlpha;
    await sweepOrientation(page, { beta: RING_BETA.top, degrees: 500, startAlpha: alpha, untilRingDone: 'top' });
    capturedCount = await readPhotoCount(page);
    await finishCapture(page);
    await expect.poll(() => countStoredPhotos(page)).toBe(capturedCount);
  });

  let serverCountAtReload = 0;
  await test.step('reload in the middle of the upload', async () => {
    const before = (await tenantA.api.getScan(scan.uuid)).photosCount;
    expect(before).toBeLessThan(capturedCount - UPLOADS_LET_THROUGH - 1);
    await letUploadsThrough(gate, UPLOADS_LET_THROUGH);
    await expect
      .poll(async () => (await tenantA.api.getScan(scan.uuid)).photosCount, { timeout: 30_000 })
      .toBe(before + UPLOADS_LET_THROUGH + 1);
    serverCountAtReload = before + UPLOADS_LET_THROUGH + 1;
    gate.isOpen = true;
    gate.requests = 0;
    await page.reload();
  });

  await test.step('resume → review → the upload skips what the server has', async () => {
    await expectView(page, 'resume');
    await expect(page.locator('[data-resume-message]')).toHaveText(`Tienes ${capturedCount} fotos guardadas de este plato en el teléfono.`);
    await page.locator('[data-resume-continue]').click();
    await expectView(page, 'review');
    await waitForUploadsDone(page);
    // Only the photos the phone had not confirmed travel again (the one whose answer was lost included)
    const unconfirmedCount = capturedCount - serverCountAtReload + 1;
    expect(gate.requests).toBeGreaterThanOrEqual(unconfirmedCount);
    expect(gate.requests).toBeLessThanOrEqual(unconfirmedCount + 2);
  });

  await test.step('submit: the final photosCount is exact, with no duplicates', async () => {
    await createModel(page, PLATE_DIAMETER_CM);
    const row = await readScanRow(scan.uuid);
    expect(row.photos_count).toBe(capturedCount);
    expect((await tenantA.api.getScan(scan.uuid)).photosCount).toBe(capturedCount);
    if (['queued', 'processing'].includes(row.status)) {
      expect(await countScanPhotoRows(scan.uuid)).toBe(capturedCount);
      expect(countStoredPhotoFiles(scan.uuid)).toBe(capturedCount);
    }
    expect(await countStoredPhotos(page)).toBe(0);
  });
});
