import { callScanAction } from '../support/admin-requests';
import { countProviderJobs } from '../support/api-log';
import { MIN_SCAN_PHOTOS, PLATE_DIAMETER_CM } from '../support/constants';
import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath, expectView, tapOpenCamera, waitForCameraLive } from '../support/scan-page';

// Review focus 2: two tabs (or a double tap) start and submit the same scan at once. There is at most one active
// scan per dish, the submit is idempotent, and one provider job means one quota slot

const SUBMIT_ATTEMPTS = 4;

test('two tabs starting and double-submitting a dish create one scan, one job, one slot', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Repochetas'));
  const firstTab = await openOwnerPage(tenantA);
  const secondTab = await firstTab.context().newPage();

  await test.step('both tabs open the camera at the same moment', async () => {
    await Promise.all([firstTab, secondTab].map((tab) => tab.goto(buildAdminUrl(buildScanPath(dishUuid)))));
    // Both taps land together: neither tab waits for the other one's scan to exist
    await Promise.all([tapOpenCamera(firstTab), tapOpenCamera(secondTab)]);
    await Promise.all([expectView(firstTab, 'camera'), expectView(secondTab, 'camera')]);
    await Promise.all([waitForCameraLive(firstTab), waitForCameraLive(secondTab)]);
  });

  const [scan, ...others] = await tenantA.api.listScans(dishUuid);
  await test.step('one active scan for the dish', async () => {
    expect(others).toEqual([]);
    expect(['CAPTURING', 'UPLOADING']).toContain(scan.status);
  });

  await test.step('double taps on "Crear modelo 3D" from both tabs', async () => {
    await tenantA.api.uploadPhotos(scan.uuid, MIN_SCAN_PHOTOS);
    const input = { uuid: scan.uuid, plateDiameterCm: PLATE_DIAMETER_CM, coverage: 100 };
    const calls = await Promise.all(
      Array.from({ length: SUBMIT_ATTEMPTS }, (_, attempt) => callScanAction(attempt % 2 === 0 ? firstTab : secondTab, 'scans.submit', input)),
    );
    for (const call of calls) expect(call.outcome).toMatchObject({ ok: true, scan: { uuid: scan.uuid, status: 'QUEUED' } });
  });

  await test.step('one quota slot and one provider job', async () => {
    expect(await tenantA.api.getArQuota()).toMatchObject({ used: 1 });
    const scans = await tenantA.api.listScans(dishUuid);
    expect(scans).toHaveLength(1);
    expect(scans[0].submittedAt).not.toBeNull();
    await tenantA.api.waitForScanStatus(scan.uuid, ['PROCESSING', 'OPTIMIZING', 'READY'], 60_000);
    expect(countProviderJobs(scan.uuid)).toBe(1);
  });
});
