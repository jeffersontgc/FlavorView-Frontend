import { createFlash } from '@flavorview/utils/flash';
import { MENU_TEMPLATE_FLASH_MESSAGES } from './restaurant/menu-templates';

export const FLASH_COOKIE = 'fv_admin_flash';

export const FLASH_MESSAGES = {
  categoryCreated: 'Categoría creada',
  categorySaved: 'Categoría guardada',
  categoryHidden: 'Categoría oculta: ya no se ve en tu menú',
  categoryShown: 'Categoría visible en tu menú',
  categoryRemoved: 'Categoría eliminada',
  dishCreated: 'Plato creado. Ya puedes agregarle opciones',
  dishSaved: 'Plato guardado',
  dishRemoved: 'Plato eliminado',
  optionCreated: 'Grupo de opciones agregado',
  optionSaved: 'Grupo de opciones guardado',
  optionRemoved: 'Grupo de opciones eliminado',
  itemCreated: 'Opción agregada',
  itemSaved: 'Opción guardada',
  itemRemoved: 'Opción eliminada',
  orderSaved: 'Orden actualizado',
  restaurantSaved: 'Cambios guardados',
  brandSaved: 'Marca guardada',
  brandReset: 'Color restablecido',
  slugSaved: 'Enlace del menú actualizado',
  wifiSaved: 'Wi-Fi guardado',
  wifiRemoved: 'Wi-Fi quitado',
  ...MENU_TEMPLATE_FLASH_MESSAGES,
} as const;

export type FlashKey = keyof typeof FLASH_MESSAGES;

export const { setFlash, consumeFlash } = createFlash<FlashKey>({
  cookieName: FLASH_COOKIE,
  messages: FLASH_MESSAGES,
  isSecure: import.meta.env.PROD,
});
