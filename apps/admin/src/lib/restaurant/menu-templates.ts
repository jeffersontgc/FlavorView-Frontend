import type { MenuTemplate } from '../../../graphql/generated/graphql';

export type MenuTemplateOption = { key: MenuTemplate; label: string };

// The ten public menu templates in the order the owner sees them (1 to 10)
export const MENU_TEMPLATE_OPTIONS: ReadonlyArray<MenuTemplateOption> = [
  { key: 'CLASICA', label: 'Clásica' },
  { key: 'IMPACTO', label: 'Impacto' },
  { key: 'GALERIA', label: 'Galería' },
  { key: 'RETRO', label: 'Retro' },
  { key: 'FRESCA', label: 'Fresca' },
  { key: 'MOSAICO', label: 'Mosaico' },
  { key: 'FEED', label: 'Feed' },
  { key: 'CRISTAL', label: 'Cristal' },
  { key: 'MERCADO', label: 'Mercado' },
  { key: 'LATERAL', label: 'Lateral' },
];

export const MENU_TEMPLATE_FIELD_NAME = 'template';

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
