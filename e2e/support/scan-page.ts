import { expect, type Locator, type Page } from '@playwright/test';
import { getRuntime } from './runtime';

// The owner's screens of the scan flow (admin), driven like a person would

export type ScanViewName =
  | 'loading'
  | 'error'
  | 'prepare'
  | 'howto'
  | 'camera'
  | 'permission'
  | 'resume'
  | 'review'
  | 'processing'
  | 'result'
  | 'failed'
  | 'desktop';

const VIEW_TIMEOUT_MS = 30_000;
const CAMERA_START_TIMEOUT_MS = 20_000;

export const buildDishPath = (categoryUuid: string, dishUuid: string): string => `/menu?categoria=${categoryUuid}&plato=${dishUuid}`;
export const buildScanPath = (dishUuid: string): string => `/menu/escanear/${dishUuid}`;
export const buildAdminUrl = (path: string): string => new URL(path, getRuntime().adminUrl).href;

export const getVisibleView = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.querySelector<HTMLElement>('[data-scan-view]:not([hidden])')?.dataset.scanView);

export const expectView = async (page: Page, view: ScanViewName, timeout = VIEW_TIMEOUT_MS): Promise<void> => {
  await expect(page.locator(`[data-scan-view="${view}"]`)).toBeVisible({ timeout });
};

export const scanCard = (page: Page): Locator => page.locator('[data-scan-card]');

export const openDish = async (page: Page, categoryUuid: string, dishUuid: string): Promise<void> => {
  await page.goto(buildAdminUrl(buildDishPath(categoryUuid, dishUuid)));
  await expect(scanCard(page)).toBeVisible();
};

// From the tips (or straight "Cómo moverte" when they were skipped) to the "Abrir cámara" tap
export const tapOpenCamera = async (page: Page): Promise<void> => {
  await expect(page.locator('[data-scan-view="prepare"]:not([hidden]), [data-scan-view="howto"]:not([hidden])')).toBeVisible({
    timeout: VIEW_TIMEOUT_MS,
  });
  if ((await getVisibleView(page)) === 'prepare') await page.locator('[data-scan-view="prepare"] [data-scan-go="howto"]').click();
  await expectView(page, 'howto');
  await page.locator('[data-scan-open-camera]').click();
};

export const openCameraFromTips = async (page: Page): Promise<void> => {
  await tapOpenCamera(page);
  await expectView(page, 'camera');
};

export const waitForCameraLive = async (page: Page): Promise<void> => {
  await expect(page.locator('[data-camera-starting]')).toBeHidden({ timeout: CAMERA_START_TIMEOUT_MS });
};

export const readPhotoCount = async (page: Page): Promise<number> => {
  const text = (await page.locator('[data-camera-count]').textContent()) ?? '';
  const match = /(\d+)/.exec(text);
  return match ? Number(match[1]) : 0;
};

export const readCameraTracks = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const stream = document.querySelector<HTMLVideoElement>('[data-camera-video]')?.srcObject;
    return stream instanceof MediaStream ? stream.getTracks().map((track) => track.readyState) : [];
  });

// Photos the phone keeps for a scan (IndexedDB `fv-scans`)
export const countStoredPhotos = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open('fv-scans');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains('photos')) {
            database.close();
            resolve(0);
            return;
          }
          const count = database.transaction('photos').objectStore('photos').count();
          count.onsuccess = () => {
            database.close();
            resolve(count.result);
          };
          count.onerror = () => reject(count.error);
        };
      }),
  );

export const finishCapture = async (page: Page): Promise<void> => {
  await expect(page.locator('[data-camera-finish]')).toHaveAttribute('data-ready', '');
  await page.locator('[data-camera-finish]').click();
  await expectView(page, 'review');
};

export const waitForUploadsDone = async (page: Page, timeout = 120_000): Promise<void> => {
  await expect(page.locator('[data-review-upload-title]')).toHaveText('Fotos subidas', { timeout });
};

export const createModel = async (page: Page, diameterCm: number): Promise<void> => {
  await page.locator('[name="plateDiameterCm"]').fill(String(diameterCm));
  await page.locator('[data-review-create]').click();
  await expectView(page, 'processing', 60_000);
};
