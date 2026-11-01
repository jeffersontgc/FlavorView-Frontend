import { MENU_LIMITS } from '@flavorview/utils/schemas/menu-fields';

// Copy of the photo gallery rows, shared by the form and its script (which renumbers rows on reorder)
export const DISH_PHOTOS_COPY = {
  title: `Fotos del plato (hasta ${MENU_LIMITS.PHOTOS_PER_DISH})`,
  help: 'La principal es la que se ve en la carta y al compartir.',
  add: 'Agregar foto',
  main: 'Principal',
} as const;

export const buildPhotoLabel = (position: number): string => `Foto ${position}`;

export const buildPhotoLinkLabel = (position: number): string => `Enlace de la foto ${position} (https)`;

export const buildPhotoCount = (count: number): string => `${count} de ${MENU_LIMITS.PHOTOS_PER_DISH}`;

export const buildPhotoActionLabels = (position: number) => ({
  main: `Usar la foto ${position} como principal`,
  up: `Subir foto ${position}`,
  down: `Bajar foto ${position}`,
  remove: `Quitar foto ${position}`,
});
