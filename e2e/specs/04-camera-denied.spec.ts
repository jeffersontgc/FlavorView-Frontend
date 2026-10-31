import { CAMERA_VIDEO_FILE } from '../support/paths';
import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath, expectView, openCameraFromTips } from '../support/scan-page';

// Review focus 5: the owner refuses the camera. A recovery screen explains how to allow it, per phone

const MOTION_ONLY = ['accelerometer', 'gyroscope', 'magnetometer'];

test('a denied camera permission shows the recovery screen', { tag: '@mobile' }, async ({ tenantA, openOwnerPage, browserType, deviceName }) => {
  // A fake camera exists, but without the auto-accepted prompt and without the permission Chromium refuses it
  const browser = await browserType.launch({
    args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${CAMERA_VIDEO_FILE}`],
  });
  try {
    const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Gallo pinto'));
    const page = await openOwnerPage(tenantA, { browser, permissions: MOTION_ONLY });
    await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
    await openCameraFromTips(page).catch(() => undefined);
    await expectView(page, 'permission');

    const recovery = page.locator('[data-scan-view="permission"]');
    await expect(recovery).toContainText('Sin acceso a la cámara');
    await expect(recovery.locator('[data-permission-steps="android"]')).toContainText('Entra a Permisos y activa Cámara.');
    await expect(recovery.locator('[data-permission-steps="ios"]')).toContainText('Abre Ajustes → Safari → Cámara.');
    await expect(recovery.locator('[data-scan-retry-camera]')).toBeVisible();

    // The steps of the owner's own phone come first
    const firstSteps = await recovery.locator('[data-permission-steps]').first().getAttribute('data-permission-steps');
    expect(firstSteps).toBe(deviceName === 'iPhone 14' ? 'ios' : 'android');

    // No camera is left running, and "Intentar de nuevo" asks again (still refused here)
    const liveTracks = await page.evaluate(() => {
      const stream = document.querySelector<HTMLVideoElement>('[data-camera-video]')?.srcObject;
      return stream instanceof MediaStream ? stream.getTracks().filter((track) => track.readyState === 'live').length : 0;
    });
    expect(liveTracks).toBe(0);
    await recovery.locator('[data-scan-retry-camera]').click();
    await expectView(page, 'permission');
  } finally {
    await browser.close();
  }
});
