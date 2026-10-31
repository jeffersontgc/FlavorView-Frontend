import { callScanAction, getScanStatusFromBff, postPhotoToBff } from '../support/admin-requests';
import { getErrorCodes, uploadPhotoToApi } from '../support/api';
import { countScanPhotoRows, readScanRow } from '../support/database';
import { buildDishName, expect, test } from '../support/fixtures';
import { buildAdminUrl, buildScanPath } from '../support/scan-page';

// Review focus 4: owner B holds owner A's scan and dish uuids. Every door (BFF upload, BFF status, each action,
// the API itself, the scan page) answers "not found", and nothing of A's changes

const NOT_FOUND = 'NOT_FOUND';
const PHOTOS_BEFORE = 3;

test('owner B gets not found on owner A’s scan everywhere and changes nothing', { tag: '@desktop' }, async ({ tenantA, tenantB, openOwnerPage }) => {
  const dishOfA = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Chancho con yuca'));
  const scanOfA = await tenantA.api.startScan(dishOfA);
  await tenantA.api.uploadPhotos(scanOfA.uuid, PHOTOS_BEFORE);
  const before = await readScanRow(scanOfA.uuid);
  expect(before).toMatchObject({ status: 'uploading', photos_count: PHOTOS_BEFORE });

  const pageOfB = await openOwnerPage(tenantB);
  await pageOfB.goto(buildAdminUrl('/menu'));

  await test.step('BFF photo upload and status: 404', async () => {
    const upload = await postPhotoToBff(pageOfB, scanOfA.uuid, PHOTOS_BEFORE);
    expect(upload.status()).toBe(404);
    expect(await upload.json()).toEqual({ error: NOT_FOUND });
    const status = await getScanStatusFromBff(pageOfB, scanOfA.uuid);
    expect(status.status()).toBe(404);
    expect(await status.json()).toEqual({ error: NOT_FOUND });
  });

  await test.step('every scan action: not found', async () => {
    const calls = await Promise.all([
      callScanAction(pageOfB, 'scans.start', { dishUuid: dishOfA }),
      callScanAction(pageOfB, 'scans.submit', { uuid: scanOfA.uuid, plateDiameterCm: 27, coverage: 100 }),
      callScanAction(pageOfB, 'scans.apply', { uuid: scanOfA.uuid }),
      callScanAction(pageOfB, 'scans.discard', { uuid: scanOfA.uuid }),
    ]);
    for (const call of calls) {
      expect(call.status).toBe(200);
      expect(call.outcome).toMatchObject({ ok: false, code: NOT_FOUND });
    }
  });

  await test.step('the API itself: not found for every operation', async () => {
    const results = await Promise.all([
      tenantB.api.call.result('mutation($d: String!) { startDishScan(dishUuid: $d) { uuid } }', { d: dishOfA }),
      tenantB.api.call.result('mutation($u: String!) { submitDishScan(uuid: $u, args: { plateDiameterCm: 27, coverage: 100 }) { uuid } }', {
        u: scanOfA.uuid,
      }),
      tenantB.api.call.result('mutation($u: String!) { applyDishScan(uuid: $u) { uuid } }', { u: scanOfA.uuid }),
      tenantB.api.call.result('mutation($u: String!) { discardDishScan(uuid: $u) { uuid } }', { u: scanOfA.uuid }),
      tenantB.api.call.result('query($u: String!) { myDishScan(uuid: $u) { uuid } }', { u: scanOfA.uuid }),
      tenantB.api.call.result('query($d: String!) { myDishScans(dishUuid: $d) { uuid } }', { d: dishOfA }),
    ]);
    for (const result of results) expect(getErrorCodes(result)).toEqual([NOT_FOUND]);
    const restUpload = await uploadPhotoToApi(await tenantB.api.call.token(), scanOfA.uuid, PHOTOS_BEFORE, 'low');
    expect(restUpload.status).toBe(404);
  });

  await test.step('the scan page of A’s dish is not found for B', async () => {
    const response = await pageOfB.goto(buildAdminUrl(buildScanPath(dishOfA)));
    expect(response?.status()).toBe(404);
    await expect(pageOfB.locator('[data-scan-flow]')).toHaveCount(0);
  });

  await test.step('A’s scan is untouched', async () => {
    const after = await readScanRow(scanOfA.uuid);
    expect(after).toEqual(before);
    expect(await countScanPhotoRows(scanOfA.uuid)).toBe(PHOTOS_BEFORE);
    expect(await tenantB.api.getArQuota()).toMatchObject({ used: 0 });
    expect(await tenantA.api.getArQuota()).toMatchObject({ used: 0 });
  });
});
