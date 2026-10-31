import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath, expectView, tapOpenCamera } from '../support/scan-page';

// Review focus 5: the owner refuses the camera. A recovery screen explains how to allow it, per phone.
// Headless Chromium cannot show a permission prompt (getUserMedia answers NotSupportedError without the
// auto-accept flag), so the refusal is the NotAllowedError a phone gives when the owner taps "Bloquear"

test('a denied camera permission shows the recovery screen', { tag: '@mobile' }, async ({ tenantA, openOwnerPage, deviceName }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Gallo pinto'));
  const page = await openOwnerPage(tenantA);
  await page.addInitScript(() => {
    const calls = { count: 0 };
    Object.assign(window, { __cameraRequests: calls });
    navigator.mediaDevices.getUserMedia = () => {
      calls.count += 1;
      return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    };
  });
  await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
  await tapOpenCamera(page);
  await expectView(page, 'permission');

  const recovery = page.locator('[data-scan-view="permission"]');
  await expect(recovery).toContainText('Sin acceso a la cámara');
  await expect(recovery.locator('[data-permission-steps="android"]')).toContainText('Entra a Permisos y activa Cámara.');
  await expect(recovery.locator('[data-permission-steps="ios"]')).toContainText('Abre Ajustes → Safari → Cámara.');

  // The steps of the owner's own phone come first
  const firstSteps = await recovery.locator('[data-permission-steps]').first().getAttribute('data-permission-steps');
  expect(firstSteps).toBe(deviceName === 'iPhone 14' ? 'ios' : 'android');

  // "Intentar de nuevo" asks again (still refused here) and lands on the same screen
  const readRequests = () => page.evaluate(() => (window as unknown as { __cameraRequests: { count: number } }).__cameraRequests.count);
  const requestsBefore = await readRequests();
  await recovery.locator('[data-scan-retry-camera]').click();
  await expect.poll(readRequests).toBe(requestsBefore + 1);
  await expectView(page, 'permission');

  // The scan exists but holds no photo: the dish can be scanned later
  const [scan] = await tenantA.api.listScans(dishUuid);
  expect(scan?.photosCount ?? 0).toBe(0);
});
