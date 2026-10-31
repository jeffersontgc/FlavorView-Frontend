import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath, expectView, openDish, scanCard } from '../support/scan-page';

// A computer never opens the camera: screen D shows a QR of this dish's scan page for the phone

test('desktop shows screen D with the QR and never asks for the camera', { tag: '@desktop' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Rondón'));
  const page = await openOwnerPage(tenantA);
  await page.addInitScript(() => {
    const calls = { count: 0 };
    Object.assign(window, { __cameraRequests: calls });
    const original = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
    if (original) {
      navigator.mediaDevices.getUserMedia = (constraints) => {
        calls.count += 1;
        return original(constraints);
      };
    }
  });

  await test.step('the inspector card shows the QR, not the button', async () => {
    await openDish(page, tenantA.categoryUuid, dishUuid);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'can_scan');
    await expect(scanCard(page).getByRole('link', { name: 'Escanear plato' })).toBeHidden();
    await expect(scanCard(page).locator('[data-menu-qr]')).toBeVisible();
  });

  await test.step('the scan page is screen D with this dish’s QR', async () => {
    await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
    await expectView(page, 'desktop');
    await expect(page.locator('#scan-desktop-qr')).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('[data-scan-view="desktop"]')).toContainText('Escanea con tu teléfono');
    await expect(page.locator('#scan-desktop-qr')).toHaveAttribute('data-menu-url', buildAdminUrl(buildScanPath(dishUuid)));
  });

  await test.step('no camera prompt and no scan started', async () => {
    expect(await page.evaluate(() => (window as unknown as { __cameraRequests: { count: number } }).__cameraRequests.count)).toBe(0);
    expect(await tenantA.api.listScans(dishUuid)).toEqual([]);
  });
});
