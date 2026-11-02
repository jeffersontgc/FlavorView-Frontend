import type { MenuTemplate } from '../../../../graphql/generated/graphql';

const MENU_TEMPLATES: readonly MenuTemplate[] = [
  'CLASICA',
  'IMPACTO',
  'GALERIA',
  'RETRO',
  'FRESCA',
  'MOSAICO',
  'FEED',
  'CRISTAL',
  'MERCADO',
  'LATERAL',
];

// The `template` query value of the preview URL, or null when it is not one of the ten templates
export const parsePreviewTemplate = (value: string | null): MenuTemplate | null =>
  MENU_TEMPLATES.find((template) => template === value) ?? null;
