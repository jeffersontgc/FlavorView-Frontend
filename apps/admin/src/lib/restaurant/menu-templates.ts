import { MENU_TEMPLATE_KEYS } from '@flavorview/utils/menu-preview';
import type { MenuTemplate } from '../../../graphql/generated/graphql';

export type MenuTemplateOption = { key: MenuTemplate; label: string };

// Exhaustive over the generated type: a template added to the API breaks the type-check until it has a label
const MENU_TEMPLATE_LABELS: Record<MenuTemplate, string> = {
  CLASICA: 'Clásica',
  IMPACTO: 'Impacto',
  GALERIA: 'Galería',
  RETRO: 'Retro',
  FRESCA: 'Fresca',
  MOSAICO: 'Mosaico',
  FEED: 'Feed',
  CRISTAL: 'Cristal',
  MERCADO: 'Mercado',
  LATERAL: 'Lateral',
};

// The ten public menu templates in the order the owner sees them (1 to 10)
export const MENU_TEMPLATE_OPTIONS: ReadonlyArray<MenuTemplateOption> = MENU_TEMPLATE_KEYS.map((key) => ({
  key,
  label: MENU_TEMPLATE_LABELS[key],
}));

export const MENU_TEMPLATE_FIELD_NAME = 'template';

// Hidden field the page adds when it posts in the background: it shows its own toast, so the action sets no flash
export const BACKGROUND_FIELD_NAME = 'background';

export const isMenuTemplate = (value: string): value is MenuTemplate =>
  MENU_TEMPLATE_OPTIONS.some((option) => option.key === value);

export const getMenuTemplateLabel = (template: MenuTemplate): string =>
  MENU_TEMPLATE_OPTIONS.find((option) => option.key === template)?.label ?? template;

export const buildMenuTemplateSavedMessage = (label: string): string => `Listo: tu menú ya usa ${label}`;

// The flash cookie only carries a key: one per template, so the toast can name the template that was saved
export type MenuTemplateFlashKey = `menuTemplateSaved.${MenuTemplate}`;

export const toMenuTemplateFlashKey = (template: MenuTemplate): MenuTemplateFlashKey => `menuTemplateSaved.${template}`;

export const MENU_TEMPLATE_FLASH_MESSAGES = Object.fromEntries(
  MENU_TEMPLATE_OPTIONS.map((option) => [toMenuTemplateFlashKey(option.key), buildMenuTemplateSavedMessage(option.label)]),
) as Record<MenuTemplateFlashKey, string>;

// The template a rejected post sent, so the radios keep it; the saved one when the post had none
export const readMenuTemplateFormValue = (formData: FormData, fallback: MenuTemplate): MenuTemplate => {
  const value = formData.get(MENU_TEMPLATE_FIELD_NAME);
  return typeof value === 'string' && isMenuTemplate(value) ? value : fallback;
};
