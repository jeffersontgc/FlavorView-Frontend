import type { Page } from '@playwright/test';
import { buildDishName, expect, test } from '../support/fixtures';
import { getRuntime } from '../support/runtime';
import { buildAdminUrl, buildDishPath } from '../support/scan-page';

// The owner adds three photos to a dish in the Menú studio, picks the main one and reorders them; after saving and
// reloading, the order and the main photo are what was chosen (and what the API stores)

const buildPhotoUrl = (name: string): string => `${getRuntime().filesUrl}/e2e-gallery/${name}.jpg`;

const getGallery = (page: Page) => page.locator('fieldset[data-dish-photos]');
const getVisibleUrlInputs = (page: Page) => getGallery(page).locator('li[data-photo-row]:not([hidden]) input[data-photo-url]');

// Links still work (existing photos, migration): behind the "Usar un enlace" disclosure of each row
const fillPhotoLink = async (page: Page, position: number, url: string): Promise<void> => {
  const row = getGallery(page).getByRole('group', { name: `Foto ${position}`, exact: true });
  await row.getByText('Usar un enlace').click();
  await row.getByLabel(`Enlace de la foto ${position} (https)`).fill(url);
};

const readVisibleUrls = (page: Page): Promise<string[]> => getVisibleUrlInputs(page).evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));

test('the owner adds three photos, picks the main one and reorders them; saved and reloaded they stay', { tag: '@desktop' }, async ({ tenantA, openOwnerPage }) => {
  const dishUuid = await tenantA.api.createDish(tenantA.categoryUuid, buildDishName('Indio viejo'));
  const [first, second, third] = ['frente', 'lado', 'arriba'].map(buildPhotoUrl);
  const page = await openOwnerPage(tenantA);
  await page.goto(buildAdminUrl(buildDishPath(tenantA.categoryUuid, dishUuid)));
  const gallery = getGallery(page);

  await test.step('add three photos', async () => {
    await expect(getVisibleUrlInputs(page)).toHaveCount(1);
    await fillPhotoLink(page, 1, first);
    await gallery.getByRole('button', { name: 'Agregar foto' }).click();
    await fillPhotoLink(page, 2, second);
    await gallery.getByRole('button', { name: 'Agregar foto' }).click();
    await fillPhotoLink(page, 3, third);
    await expect(gallery.locator('[data-photo-count]')).toHaveText('3 de 5');
  });

  await test.step('choose the 3rd as main and move it up one place', async () => {
    await gallery.getByRole('radio', { name: 'Usar la foto 3 como principal' }).check();
    await gallery.getByRole('button', { name: 'Subir foto 3' }).click();
    expect(await readVisibleUrls(page)).toEqual([first, third, second]);
    await expect(gallery.getByRole('radio', { name: 'Usar la foto 2 como principal' })).toBeChecked();
  });

  await test.step('save and reload: the order and the main photo are kept', async () => {
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect.poll(async () => (await tenantA.api.getDishPhotos(dishUuid)).imageUrls).toEqual([first, third, second]);
    expect((await tenantA.api.getDishPhotos(dishUuid)).imageUrl).toBe(third);

    await page.reload();
    expect(await readVisibleUrls(page)).toEqual([first, third, second]);
    await expect(gallery.getByRole('radio', { name: 'Usar la foto 2 como principal' })).toBeChecked();
    await expect(gallery.locator('[data-photo-count]')).toHaveText('3 de 5');
  });

  await test.step('removing the main photo makes the next one main (not saved)', async () => {
    await gallery.getByRole('button', { name: 'Quitar foto 2' }).click();
    expect(await readVisibleUrls(page)).toEqual([first, second]);
    await expect(gallery.getByRole('radio', { name: 'Usar la foto 2 como principal' })).toBeChecked();
    await expect(gallery.locator('[data-photo-count]')).toHaveText('2 de 5');
  });
});
