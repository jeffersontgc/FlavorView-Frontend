import type { Locator, Page } from '@playwright/test';
import { GALLERY_DISH_NAME, GALLERY_PHOTO_COUNT } from './support/menu-data';
import { getDishRow, getSheet, isChromium, openDishByTap, scrollDishIntoView } from './support/menu-page';
import { expect, test } from './support/menu-test';

// Dish photo gallery: the list shows the main photo; the sheet is a scroll-snap slider with the main photo first
// (the seed's main is the 2nd photo of three), and the dish with a model has the 3D viewer as its first slide

const MODEL_DISH = 'Churrasco con chimichurri';
// In the owner's order gallery-1, gallery-2 (main), gallery-3: the menu shows the main one first
const MAIN_FIRST_FILES = ['gallery-2.jpg', 'gallery-1.jpg', 'gallery-3.jpg'];
const SWIPE_STEPS = 8;
const FRAME_MS = 16;

// The original file behind a menu image: the image endpoint carries it in `href`, the fallback is the file itself
const readPhotoFile = async (image: Locator): Promise<string> => {
  const src = (await image.getAttribute('src')) ?? '';
  const url = new URL(src, 'http://menu.test');
  return (url.searchParams.get('href') ?? url.href).split('/').at(-1) ?? '';
};

const getSlides = (page: Page): Locator => getSheet(page).locator('[data-gallery-slide]');
const getTrack = (page: Page): Locator => getSheet(page).locator('[data-gallery-track]');
const getCurrentDot = (page: Page): Locator => getSheet(page).locator('button[data-gallery-dot][aria-current="true"]');

const readScrollLeft = (track: Locator): Promise<number> => track.evaluate((element) => Math.round(element.scrollLeft));

// A horizontal finger swipe on the strip (Chromium only: real touch events through CDP)
const swipeLeft = async (page: Page, track: Locator): Promise<void> => {
  const box = await track.boundingBox();
  if (!box) throw new Error('Gallery not visible');
  const y = box.y + box.height / 2;
  const startX = box.x + box.width * 0.85;
  const distance = box.width * 0.7;
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y, id: 1 }] });
  for (let step = 1; step <= SWIPE_STEPS; step++) {
    await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX - (distance * step) / SWIPE_STEPS, y, id: 1 }] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
};

test.describe('dish photo gallery', () => {
  test.beforeEach(async ({ page, menus, skipSplash, menuUrl }) => {
    await skipSplash(page, menus.carta);
    await page.goto(menuUrl(menus.carta));
  });

  test('the list shows the main photo and the sheet slides start with it', async ({ page }) => {
    await scrollDishIntoView(page, GALLERY_DISH_NAME);
    expect(await readPhotoFile(getDishRow(page, GALLERY_DISH_NAME).locator('img'))).toBe(MAIN_FIRST_FILES[0]);

    await openDishByTap(page, GALLERY_DISH_NAME);
    const slides = getSlides(page);
    await expect(slides).toHaveCount(GALLERY_PHOTO_COUNT);
    await expect(getSheet(page).locator('[data-dish-gallery]')).toHaveAttribute('aria-roledescription', 'carrusel');
    for (const [index, file] of MAIN_FIRST_FILES.entries()) {
      await expect(slides.nth(index)).toHaveAttribute('aria-label', `Foto ${index + 1} de ${GALLERY_PHOTO_COUNT}`);
      expect(await readPhotoFile(slides.nth(index).locator('img'))).toBe(file);
    }
    // Phones get dots, never arrows
    await expect(getSheet(page).locator('button[data-gallery-dot]')).toHaveCount(GALLERY_PHOTO_COUNT);
    await expect(getSheet(page).getByRole('button', { name: 'Foto siguiente' })).toBeHidden();
    await expect(getCurrentDot(page)).toHaveAttribute('data-gallery-dot', '0');
  });

  test('swipe, the dots and the arrow keys change the slide', async ({ page }) => {
    await scrollDishIntoView(page, GALLERY_DISH_NAME);
    await openDishByTap(page, GALLERY_DISH_NAME);
    const track = getTrack(page);
    const slideWidth = await track.evaluate((element) => element.clientWidth);

    if (isChromium(page)) {
      await swipeLeft(page, track);
      await expect.poll(() => readScrollLeft(track)).toBe(slideWidth);
      await expect(getCurrentDot(page)).toHaveAttribute('data-gallery-dot', '1');
    }

    await getSheet(page).getByRole('button', { name: `Ir a Foto 3 de ${GALLERY_PHOTO_COUNT}` }).tap();
    await expect.poll(() => readScrollLeft(track)).toBe(slideWidth * 2);
    await expect(getCurrentDot(page)).toHaveAttribute('data-gallery-dot', '2');

    await track.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => readScrollLeft(track)).toBe(slideWidth);
    await page.keyboard.press('Home');
    await expect.poll(() => readScrollLeft(track)).toBe(0);
    await expect(getCurrentDot(page)).toHaveAttribute('data-gallery-dot', '0');
  });

  test('the dish with a model has the 3D viewer as its first slide, then its photo', async ({ page }) => {
    await scrollDishIntoView(page, MODEL_DISH);
    await openDishByTap(page, MODEL_DISH);
    const slides = getSlides(page);
    await expect(slides).toHaveCount(2);
    await expect(slides.first()).toHaveAttribute('aria-label', 'Modelo 3D 1 de 2');
    await expect(slides.first().locator('model-viewer')).toHaveCount(1);
    await expect(slides.nth(1)).toHaveAttribute('aria-label', 'Foto 2 de 2');
    // Horizontal drags on the viewer turn the model: the dots change the slide there
    await getSheet(page).getByRole('button', { name: 'Ir a Foto 2 de 2' }).tap();
    await expect(getCurrentDot(page)).toHaveAttribute('data-gallery-dot', '1');
  });
});
