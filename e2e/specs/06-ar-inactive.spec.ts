import { getErrorCodes } from '../support/api';
import { AR_INACTIVE_COPY, AR_LIMIT } from '../support/constants';
import { buildDishName, expect, test } from '../support/fixtures';
import { readPublicMenuDish, setArAccess } from '../support/flavorview-api';
import { buildAdminUrl, buildScanPath, openDish, scanCard } from '../support/scan-page';

// AR inactive: no scan button (the spec copy instead), the public menu hides the models, nothing is deleted

const MODEL = { modelGlbUrl: 'https://cdn.example.com/e2e/plato.glb', modelUsdzUrl: 'https://cdn.example.com/e2e/plato.usdz' };

test('AR inactive hides the scan button and the public models, and keeps them', { tag: '@mobile' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Vaho'), MODEL);
  expect(await readPublicMenuDish(tenantA.slug, dishUuid)).toMatchObject(MODEL);

  await setArAccess(tenantA.restaurantUuid, false, AR_LIMIT);
  const page = await openOwnerPage(tenantA);

  await test.step('no button, the spec copy instead', async () => {
    await openDish(page, tenantA.categoryUuid, dishUuid);
    await expect(scanCard(page)).toHaveAttribute('data-scan-card', 'inactive');
    await expect(scanCard(page)).toContainText(AR_INACTIVE_COPY);
    await expect(scanCard(page).getByRole('link')).toHaveCount(0);
    await page.goto(buildAdminUrl(buildScanPath(dishUuid)));
    await expect(page.getByText(AR_INACTIVE_COPY)).toBeVisible();
    await expect(page.locator('[data-scan-flow]')).toHaveCount(0);
  });

  await test.step('the API refuses a scan as well', async () => {
    expect(getErrorCodes(await tenantA.api.startScanResult(dishUuid))).toEqual(['AR_INACTIVE']);
  });

  await test.step('the public menu hides the models, the dish keeps them', async () => {
    expect(await readPublicMenuDish(tenantA.slug, dishUuid)).toMatchObject({ modelGlbUrl: null, modelUsdzUrl: null });
    expect(await tenantA.api.getDish(dishUuid)).toMatchObject(MODEL);
  });

  await test.step('turning AR back on shows them again', async () => {
    await setArAccess(tenantA.restaurantUuid, true, AR_LIMIT);
    expect(await readPublicMenuDish(tenantA.slug, dishUuid)).toMatchObject(MODEL);
  });
});
