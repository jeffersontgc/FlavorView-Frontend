import { createFlash } from '@flavorview/utils/flash';

export const FLASH_COOKIE = 'fv_console_flash';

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

export const { setFlash, consumeFlash } = createFlash<FlashKey>({
  cookieName: FLASH_COOKIE,
  messages: FLASH_MESSAGES,
  isSecure: import.meta.env.PROD,
});
