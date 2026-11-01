import { describe, expect, it } from 'vitest';
import { buildDishSchema } from '@flavorview/utils/schemas/dish.schema';
import { MENU_SCHEMA_MESSAGES } from '@flavorview/utils/schemas/menu-fields';
import { toValidationFailure } from '@flavorview/utils/form-errors';
import {
  buildDishPhotoSlots,
  countFilledSlots,
  DISH_PHOTO_FORM_NAMES,
  getMainPhotoUrl,
  readDishPhotoSlots,
  toDishPhotosCandidate,
  toPhotoSlotErrors,
} from './dish-photos-form';

const FRONT = 'https://cdn.example.com/front.jpg';
const SIDE = 'https://cdn.example.com/side.jpg';
const TOP = 'https://cdn.example.com/top.jpg';
const FILES_URL = 'http://localhost:3000/files';
const VALID_DISH = { categoryUuid: '8b7a6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d', name: 'Tacos', price: 10, isAvailable: true };

// The gallery as the browser posts it: five URL slots with their keys, and the checked "Principal"
const postGallery = (rows: [key: string, url: string][], mainKey?: string): FormData => {
  const formData = new FormData();
  rows.forEach(([key, url]) => {
    formData.append(DISH_PHOTO_FORM_NAMES.key, key);
    formData.append(DISH_PHOTO_FORM_NAMES.url, url);
  });
  if (mainKey !== undefined) formData.set(DISH_PHOTO_FORM_NAMES.main, mainKey);
  return formData;
};

describe('dish photo slots', () => {
  it('renders a saved dish as its photos in order, then empty slots, with its main photo checked', () => {
    const photos = buildDishPhotoSlots([FRONT, SIDE, TOP], SIDE);

    expect(photos.slots.map((slot) => slot.url)).toEqual([FRONT, SIDE, TOP, '', '']);
    expect(photos.mainKey).toBe('1');
    expect(countFilledSlots(photos)).toBe(3);
  });

  it('checks the first slot for a dish without photos', () => {
    expect(buildDishPhotoSlots([], null)).toMatchObject({ mainKey: '0' });
  });

  it('sends the filled slots in the posted order and the photo of the checked slot as main', () => {
    // The owner moved the 3rd row to the top and chose it as main; two slots stayed empty
    const formData = postGallery([['2', TOP], ['0', FRONT], ['3', ''], ['1', SIDE], ['4', '  ']], '2');

    const candidate = toDishPhotosCandidate(readDishPhotoSlots(formData));

    expect(candidate).toEqual({ imageUrls: [TOP, FRONT, SIDE], imageUrl: TOP, slotIndexes: [0, 1, 3] });
  });

  it('trims the URLs and makes the first photo main when the checked slot is empty', () => {
    const formData = postGallery([['0', ''], ['1', `  ${SIDE} `], ['2', FRONT], ['3', ''], ['4', '']], '0');

    expect(toDishPhotosCandidate(readDishPhotoSlots(formData))).toMatchObject({ imageUrls: [SIDE, FRONT], imageUrl: SIDE });
  });

  it('sends an empty gallery and no main photo when every slot is empty', () => {
    const formData = postGallery([['0', ''], ['1', ''], ['2', ''], ['3', ''], ['4', '']], '0');

    expect(toDishPhotosCandidate(readDishPhotoSlots(formData))).toEqual({ imageUrls: [], imageUrl: undefined, slotIndexes: [] });
  });

  it('reads at most five slots and keys them by position when the posted keys are not trustworthy', () => {
    const formData = postGallery(
      [['0', FRONT], ['0', SIDE], ['9', TOP], ['3', 'https://cdn.example.com/4.jpg'], ['4', 'https://cdn.example.com/5.jpg'], ['5', 'https://cdn.example.com/6.jpg']],
      '9',
    );

    const photos = readDishPhotoSlots(formData);

    expect(photos.slots.map((slot) => slot.key)).toEqual(['0', '1', '2', '3', '4']);
    expect(photos.slots).toHaveLength(5);
    expect(photos.mainKey).toBe('0');
    expect(getMainPhotoUrl(photos)).toBe(FRONT);
  });

  it('puts a schema error of the nth photo under the slot it was typed in, and list errors under the gallery', () => {
    const formData = postGallery([['0', FRONT], ['1', ''], ['2', 'http://evil.example.com/a.jpg'], ['3', FRONT], ['4', '']], '0');
    const candidate = toDishPhotosCandidate(readDishPhotoSlots(formData));
    const result = buildDishSchema(FILES_URL).safeParse({ ...VALID_DISH, ...candidate });

    expect(result.success).toBe(false);
    const { fieldErrors } = toValidationFailure(result.error?.issues ?? []);
    expect(toPhotoSlotErrors(fieldErrors, candidate.slotIndexes)).toEqual({
      'photoUrls.2': MENU_SCHEMA_MESSAGES.URL_INVALID,
      'photoUrls.3': MENU_SCHEMA_MESSAGES.PHOTO_DUPLICATE,
    });
    expect(toPhotoSlotErrors({ imageUrl: MENU_SCHEMA_MESSAGES.MAIN_PHOTO_MISSING, name: 'x' }, [])).toEqual({
      photoUrls: MENU_SCHEMA_MESSAGES.MAIN_PHOTO_MISSING,
      name: 'x',
    });
  });

  it('accepts a photo of our own storage and refuses a main photo outside the list', () => {
    const stored = `${FILES_URL}/dishes/a.jpg`;
    const schema = buildDishSchema(FILES_URL);


    expect(schema.safeParse({ ...VALID_DISH, imageUrls: [stored], imageUrl: stored }).success).toBe(true);
    const result = schema.safeParse({ ...VALID_DISH, imageUrls: [FRONT], imageUrl: SIDE });
    expect(result.error?.issues[0]).toMatchObject({ path: ['imageUrl'], message: MENU_SCHEMA_MESSAGES.MAIN_PHOTO_MISSING });
  });
});
