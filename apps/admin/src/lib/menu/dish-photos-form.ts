import type { FieldErrors } from '@flavorview/utils/form-errors';
import { readFormText } from '@flavorview/utils/form-errors';
import { MENU_LIMITS } from '@flavorview/utils/schemas/menu-fields';

/**
 * The photo gallery of the dish form. It always posts MENU_LIMITS.PHOTOS_PER_DISH slots (so it works
 * without JS; empty ones are ignored). Each slot carries a stable key that travels with its row when the
 * owner reorders, and the "Principal" radio posts the key of the main slot.
 */
export const DISH_PHOTO_FORM_NAMES = {
  url: 'photoUrls',
  key: 'photoKeys',
  main: 'mainPhoto',
} as const;

// The error of the whole gallery (and the prefix of each slot's error: "photoUrls.2")
export const DISH_PHOTOS_FIELD = DISH_PHOTO_FORM_NAMES.url;

export type DishPhotoSlot = { key: string; url: string };

export type DishPhotoSlots = { slots: DishPhotoSlot[]; mainKey: string };

export type DishPhotosCandidate = {
  imageUrls: string[];
  imageUrl: string | undefined;
  // Slot of each photo of imageUrls, to put a photo's error under its row
  slotIndexes: number[];
};

const SLOT_KEYS: readonly string[] = Array.from({ length: MENU_LIMITS.PHOTOS_PER_DISH }, (_, index) => String(index));

const IMAGE_URLS_ISSUE = /^imageUrls\.(\d+)$/;

export const getPhotoSlotField = (slotIndex: number): string => `${DISH_PHOTOS_FIELD}.${slotIndex}`;

export const PHOTO_SLOT_FIELDS: readonly string[] = SLOT_KEYS.map((_, index) => getPhotoSlotField(index));

// Slots of a saved dish: its photos in order, then empty ones; the main photo's slot is checked
export const buildDishPhotoSlots = (imageUrls: readonly string[], imageUrl: string | null): DishPhotoSlots => {
  const mainIndex = imageUrl ? imageUrls.indexOf(imageUrl) : -1;
  return {
    slots: SLOT_KEYS.map((key, index) => ({ key, url: imageUrls[index] ?? '' })),
    mainKey: String(Math.max(mainIndex, 0)),
  };
};

export const buildEmptyDishPhotoSlots = (): DishPhotoSlots => buildDishPhotoSlots([], null);

// Posted keys are trusted only when they are the known keys, each once; otherwise slots are keyed by position
const readSlotKeys = (formData: FormData, slotCount: number): readonly string[] => {
  const posted = formData.getAll(DISH_PHOTO_FORM_NAMES.key).map((value) => (typeof value === 'string' ? value : ''));
  const isValid =
    posted.length === slotCount && new Set(posted).size === posted.length && posted.every((key) => SLOT_KEYS.includes(key));
  return isValid ? posted : SLOT_KEYS;
};

export const readDishPhotoSlots = (formData: FormData): DishPhotoSlots => {
  const urls = formData
    .getAll(DISH_PHOTO_FORM_NAMES.url)
    .slice(0, MENU_LIMITS.PHOTOS_PER_DISH)
    .map((value) => (typeof value === 'string' ? value : ''));
  const keys = readSlotKeys(formData, urls.length);
  const slots = SLOT_KEYS.map((slotKey, index) => ({ key: keys[index] ?? slotKey, url: urls[index] ?? '' }));
  const postedMain = readFormText(formData, DISH_PHOTO_FORM_NAMES.main);
  const firstKey = slots[0]?.key ?? '';
  return { slots, mainKey: slots.some((slot) => slot.key === postedMain) ? postedMain : firstKey };
};

// The photos to send: filled slots in order; the chosen main, or the first photo when its slot is empty
export const toDishPhotosCandidate = ({ slots, mainKey }: DishPhotoSlots): DishPhotosCandidate => {
  const filled = slots
    .map((slot, index) => ({ key: slot.key, url: slot.url.trim(), index }))
    .filter((slot) => slot.url !== '');
  const main = filled.find((slot) => slot.key === mainKey) ?? filled[0];
  return {
    imageUrls: filled.map((slot) => slot.url),
    imageUrl: main?.url,
    slotIndexes: filled.map((slot) => slot.index),
  };
};

export const countFilledSlots = ({ slots }: DishPhotoSlots): number => slots.filter((slot) => slot.url.trim() !== '').length;

// The main photo shown by the preview (empty when there is none)
export const getMainPhotoUrl = (photos: DishPhotoSlots): string => toDishPhotosCandidate(photos).imageUrl ?? '';

/**
 * Schema errors point to the photo list ("imageUrls.1" is the 2nd filled photo): each one goes under its
 * slot, and the list-wide ones (main photo, too many) under the gallery.
 */
export const toPhotoSlotErrors = (fieldErrors: FieldErrors, slotIndexes: readonly number[]): FieldErrors =>
  Object.fromEntries(
    Object.entries(fieldErrors).map(([field, message]) => {
      const photoIndex = IMAGE_URLS_ISSUE.exec(field)?.[1];
      const slotIndex = photoIndex === undefined ? undefined : slotIndexes[Number(photoIndex)];
      if (slotIndex !== undefined) return [getPhotoSlotField(slotIndex), message];
      if (field === 'imageUrls' || field === 'imageUrl') return [DISH_PHOTOS_FIELD, message];
      return [field, message];
    }),
  );
