import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath, expectView, readCameraTracks, tapOpenCamera, waitForCameraLive } from '../support/scan-page';

// Review focus 5: the owner refuses the camera. A recovery screen explains how to allow it, per phone, and
// "Intentar de nuevo" works once the camera is allowed.
// Headless Chromium cannot show a permission prompt (getUserMedia answers NotSupportedError without the
// auto-accept flag), so the refusal is the NotAllowedError a phone gives when the owner taps "Bloquear"

type CameraSwitch = { isDenied: boolean; requests: number };

test('a denied camera permission shows the recovery screen, and retry recovers', { tag: '@mobile' }, async ({ tenantA, openOwnerPage, deviceName }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Gallo pinto'));
  const page = await openOwnerPage(tenantA);
  await page.addInitScript(() => {
    const camera: CameraSwitch = { isDenied: true, requests: 0 };
    Object.assign(window, { __camera: camera });
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (constraints) => {
      camera.requests += 1;
      return camera.isDenied ? Promise.reject(new DOMException('Permission denied', 'NotAllowedError')) : getUserMedia(constraints);
    };
  });
  const readCamera = () => page.evaluate(() => (window as unknown as { __camera: CameraSwitch }).__camera);

  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await tapOpenCamera(page);
  await expectView(page, 'permission');

  const recovery = page.locator('[data-scan-view="permission"]');
  await test.step('the recovery steps, the owner’s phone first', async () => {
    await expect(recovery).toContainText('Sin acceso a la cámara');
    await expect(recovery.locator('[data-permission-steps="android"]')).toContainText('Entra a Permisos y activa Cámara.');
    await expect(recovery.locator('[data-permission-steps="ios"]')).toContainText('Abre Ajustes → Safari → Cámara.');
    const firstSteps = await recovery.locator('[data-permission-steps]').first().getAttribute('data-permission-steps');
    expect(firstSteps).toBe(deviceName === 'iPhone 14' ? 'ios' : 'android');
    expect(await readCameraTracks(page)).toEqual([]);
  });

  await test.step('"Intentar de nuevo" while still refused stays on the recovery screen', async () => {
    const before = (await readCamera()).requests;
    await recovery.locator('[data-scan-retry-camera]').click();
    await expect.poll(async () => (await readCamera()).requests).toBe(before + 1);
    await expectView(page, 'permission');
    expect(new URL(page.url()).pathname).toBe(buildScanPath(dishUuid));
  });

  await test.step('once the camera is allowed, "Intentar de nuevo" opens it', async () => {
    await page.evaluate(() => {
      (window as unknown as { __camera: CameraSwitch }).__camera.isDenied = false;
    });
    await recovery.locator('[data-scan-retry-camera]').click();
    await expectView(page, 'camera');
    await waitForCameraLive(page);
    expect(await readCameraTracks(page)).toEqual(expect.arrayContaining(['live']));
    const scans = await tenantA.api.listScans(dishUuid);
    expect(scans).toHaveLength(1);
  });
});
