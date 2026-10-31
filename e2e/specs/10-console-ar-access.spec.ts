import { buildDishName, expect, test } from '../support/fixtures';
import { readRestaurantArFields, setArAccess } from '../support/flavorview-api';

// Root sets a restaurant's AR access in the console (detail → edit) and reads "N de M usados" back

const NEW_LIMIT = 7;

test('root edits the AR fields in the console and sees "N de M usados"', { tag: '@desktop' }, async ({ tenantA, openRootConsolePage }) => {
  // One dish already holds a slot
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Sopa de queso'));
  await tenantA.api.createSubmittedScan(dishUuid);
  await setArAccess(tenantA.restaurantUuid, false, 0);

  const page = await openRootConsolePage();
  const detailPath = `/restaurants/${tenantA.restaurantUuid}`;

  await test.step('the detail shows AR inactive', async () => {
    await page.goto(detailPath);
    await expect(page.getByText('Platos en 3D', { exact: true })).toBeVisible();
    await expect(page.locator('main')).toContainText('Inactivo');
  });

  await test.step('root turns AR on with a limit of 7', async () => {
    await page.goto(`${detailPath}/edit`);
    const arSwitch = page.getByRole('switch', { name: 'Platos en 3D (AR)' });
    await expect(arSwitch).not.toBeChecked();
    await arSwitch.check({ force: true });
    await page.getByLabel('Límite de platos en 3D').fill(String(NEW_LIMIT));
    await Promise.all([page.waitForURL((url) => url.pathname === detailPath), page.getByRole('button', { name: 'Guardar cambios' }).click()]);
  });

  await test.step('the detail reads "Activo · 1 de 7 usados"', async () => {
    await expect(page.locator('main')).toContainText(`Activo · 1 de ${NEW_LIMIT} usados`);
    expect(await readRestaurantArFields(tenantA.restaurantUuid)).toEqual({ arDishesActive: true, arDishesLimit: NEW_LIMIT });
    expect(await tenantA.api.getArQuota()).toEqual({ active: true, limit: NEW_LIMIT, used: 1, remaining: NEW_LIMIT - 1 });
  });

  await test.step('turning it off again keeps the limit', async () => {
    await page.goto(`${detailPath}/edit`);
    await expect(page.getByLabel('Límite de platos en 3D')).toHaveValue(String(NEW_LIMIT));
    await page.getByRole('switch', { name: 'Platos en 3D (AR)' }).uncheck({ force: true });
    await Promise.all([page.waitForURL((url) => url.pathname === detailPath), page.getByRole('button', { name: 'Guardar cambios' }).click()]);
    await expect(page.locator('main')).toContainText('Inactivo');
    expect(await readRestaurantArFields(tenantA.restaurantUuid)).toEqual({ arDishesActive: false, arDishesLimit: NEW_LIMIT });
  });
});
