import { countProviderJobs } from '../support/api-log';
import { buildDishName, expect, test } from '../support/fixtures';
import { readPublicMenuDish } from '../support/flavorview-api';
import { failScanAtProvider, UNKNOWN_JOB_FAILURE_REASON } from '../support/provider-failure';
import { buildAdminUrl, buildScanPath, expectView, openDish, scanCard } from '../support/scan-page';

// Review focus 3: the provider fails a rescan. The scan ends `failed` with a clear reason and "Intentar de nuevo",
// no second provider job is created, the dish keeps its previous model and its 3D slot

test('a provider failure shows the failed state and retry, and keeps the previous model', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const { api } = tenantA;
  const dishUuid = await api.createDish(tenantA.categoryUuid, buildDishName('Pío quinto'));

  const applied = await test.step('a first scan is ready and applied', async () => {
    const first = await api.createSubmittedScan(dishUuid);
    await api.waitForScanStatus(first.uuid, ['READY']);
    return api.applyScan(first.uuid);
  });
  expect(applied.status).toBe('APPLIED');

  const failed = await test.step('the provider fails the rescan', async () => {
    const rescan = await api.createSubmittedScan(dishUuid);
    return failScanAtProvider(api, rescan.uuid);
  });
  expect(failed.failureReason).toBe(UNKNOWN_JOB_FAILURE_REASON);
  expect(countProviderJobs(failed.uuid)).toBe(1);

  const page = await openOwnerPage(tenantA);

  await test.step('the card shows the failure and "Intentar de nuevo"', async () => {
    await openDish(page, tenantA.categoryUuid, dishUuid);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'failed');
    await expect(scanCard(page)).toContainText('No pudimos crear el modelo 3D');
    await expect(scanCard(page)).toContainText(UNKNOWN_JOB_FAILURE_REASON);
    await expect(scanCard(page)).toContainText('Te queda 1 escaneo para este plato');
    await expect(scanCard(page).getByRole('link', { name: 'Intentar de nuevo' })).toBeVisible();
  });

  await test.step('the scan page shows the reason, and retry starts a new scan', async () => {
    await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
    await expectView(page, 'failed');
    await expect(page.locator('[data-failed-reason]')).toHaveText(UNKNOWN_JOB_FAILURE_REASON);
    const retry = page.locator('[data-scan-view="failed"] [data-scan-rescan]');
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(page.locator('[data-scan-view="prepare"]:not([hidden]), [data-scan-view="howto"]:not([hidden])')).toBeVisible();
  });

  await test.step('the dish keeps its previous model and its slot', async () => {
    expect(await api.getDish(dishUuid)).toMatchObject({ modelGlbUrl: applied.glbUrl, modelUsdzUrl: applied.usdzUrl, arSlotConsumed: true });
    expect((await api.getScan(applied.uuid)).status).toBe('APPLIED');
    expect(await readPublicMenuDish(tenantA.slug, dishUuid)).toMatchObject({ modelGlbUrl: applied.glbUrl, modelUsdzUrl: applied.usdzUrl });
    expect(await api.getArQuota()).toMatchObject({ used: 1 });
  });
});
