import { getErrorCodes } from '../support/api';
import { AR_LIMIT, AR_LIMIT_COPY, DISH_SCAN_LIMIT_COPY, MAX_SCANS_PER_DISH } from '../support/constants';
import { buildDishName, expect, test } from '../support/fixtures';
import { setArAccess } from '../support/flavorview-api';
import { failScanAtProvider } from '../support/provider-failure';
import { buildAdminUrl, buildScanPath, expectView, openDish, scanCard } from '../support/scan-page';

// The restaurant quota counts dishes with 3D (a slot is taken on the first scan sent to the provider) and every
// dish has at most 3 scans sent. Scans are set up through the API; the owner's screens are checked on the phone

test('limit reached, rescans of a counted dish, and the 4th scan of a dish', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  await setArAccess(tenantA.restaurantUuid, true, AR_LIMIT);
  const { api } = tenantA;
  const dish1 = await api.createDish(tenantA.categoryUuid, buildDishName('Sopa de mondongo'));
  const dish2 = await api.createDish(tenantA.categoryUuid, buildDishName('Baho'));
  const dish3 = await api.createDish(tenantA.categoryUuid, buildDishName('Quesillo'));

  await test.step('two dishes take both slots', async () => {
    const first = await api.createSubmittedScan(dish1);
    const second = await api.createSubmittedScan(dish2);
    expect(await api.getArQuota()).toMatchObject({ used: 2, limit: AR_LIMIT, remaining: 0 });
    // The provider fails both: a failed scan keeps its slot
    await Promise.all([failScanAtProvider(api, first.uuid), failScanAtProvider(api, second.uuid)]);
    expect(await api.getArQuota()).toMatchObject({ used: 2, remaining: 0 });
  });

  const page = await openOwnerPage(tenantA);

  await test.step('the third dish shows the limit card instead of the button', async () => {
    await openDish(page, tenantA.categoryUuid, dish3);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'quota_limit');
    await expect(scanCard(page)).toContainText(`Usaste 2 de ${AR_LIMIT} platos en 3D`);
    await expect(scanCard(page)).toContainText(AR_LIMIT_COPY);
    await expect(scanCard(page).getByRole('link', { name: 'Escanear plato' })).toHaveCount(0);
    await page.goto(buildAdminUrl(buildScanPath(dish3)));
    await expect(page.locator('#scan-notice-title')).toHaveText(`Usaste 2 de ${AR_LIMIT} platos en 3D`);
    expect(getErrorCodes(await api.startScanResult(dish3))).toEqual(['AR_LIMIT_REACHED']);
    expect(await api.listScans(dish3)).toEqual([]);
  });

  await test.step('a dish that already holds a slot can scan again', async () => {
    await openDish(page, tenantA.categoryUuid, dish1);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'failed');
    await expect(scanCard(page)).toContainText('Te quedan 2 escaneos para este plato');
    await scanCard(page).getByRole('link', { name: 'Intentar de nuevo' }).click();
    await expectView(page, 'failed');
    await page.locator('[data-scan-view="failed"] [data-scan-rescan]').click();
    await expectView(page, 'prepare');
    const rescan = await api.createSubmittedScan(dish1);
    expect(rescan.status).toBe('QUEUED');
    expect(await api.getArQuota()).toMatchObject({ used: 2, remaining: 0 });
    await failScanAtProvider(api, rescan.uuid);
  });

  await test.step('the 4th scan of one dish is blocked', async () => {
    const third = await api.createSubmittedScan(dish1);
    expect(third.status).toBe('QUEUED');
    await failScanAtProvider(api, third.uuid);
    const sent = (await api.listScans(dish1)).filter(({ submittedAt }) => submittedAt !== null);
    expect(sent).toHaveLength(MAX_SCANS_PER_DISH);
    expect(getErrorCodes(await api.startScanResult(dish1))).toEqual(['DISH_SCAN_LIMIT']);

    await openDish(page, tenantA.categoryUuid, dish1);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'failed');
    await expect(scanCard(page).getByRole('link', { name: 'Intentar de nuevo' })).toHaveCount(0);
    await page.goto(buildAdminUrl(buildScanPath(dish1)));
    await expectView(page, 'failed');
    await expect(page.locator('[data-scan-view="failed"] [data-scan-rescan-blocked]')).toHaveText(DISH_SCAN_LIMIT_COPY);
    await expect(page.locator('[data-scan-view="failed"] [data-scan-rescan]')).toBeHidden();
    expect(await api.getArQuota()).toMatchObject({ used: 2, remaining: 0 });
  });
});
