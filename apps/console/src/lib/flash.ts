import type { AstroCookies } from 'astro';

export const FLASH_COOKIE = 'fv_console_flash';

const FLASH_MAX_AGE_SECONDS = 60;

// The cookie only carries a key: the copy lives here, so nothing typed by the user can end up in it
export const FLASH_MESSAGES = {
  restaurantCreated: 'Restaurante creado',
  restaurantUpdated: 'Cambios guardados',
  restaurantActivated: 'Restaurante activado',
  restaurantDeactivated: 'Restaurante desactivado',
  restaurantRemoved: 'Restaurante eliminado',
  ownerDeactivated: 'Owner dado de baja',
  ownerActivated: 'Owner reactivado',
} as const;

export type FlashKey = keyof typeof FLASH_MESSAGES;

const isFlashKey = (value: string | undefined): value is FlashKey =>
  value !== undefined && Object.hasOwn(FLASH_MESSAGES, value);

export const setFlash = (cookies: AstroCookies, key: FlashKey): void => {
  cookies.set(FLASH_COOKIE, key, {
    httpOnly: true,
    sameSite: 'strict',
    secure: import.meta.env.PROD,
    path: '/',
    maxAge: FLASH_MAX_AGE_SECONDS,
  });
};

// Reads and clears: a flash is shown once
export const consumeFlash = (cookies: AstroCookies): string | undefined => {
  const key = cookies.get(FLASH_COOKIE)?.value;
  if (key === undefined) return undefined;
  cookies.delete(FLASH_COOKIE, { path: '/' });
  return isFlashKey(key) ? FLASH_MESSAGES[key] : undefined;
};
