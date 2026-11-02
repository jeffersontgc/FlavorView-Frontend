// The ten public menu templates in the order the owner sees them (1 to 10). The apps check this list against
// their generated `MenuTemplate` type, so a template added to the API breaks their type-check until it is listed
export const MENU_TEMPLATE_KEYS = [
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
] as const;

// Query of the owner-only preview page of the public web app (`/vista-previa`), shared by the admin that builds
// the URL and the web app that reads it
export const PREVIEW_TOKEN_PARAM = 'token';
export const PREVIEW_TEMPLATE_PARAM = 'template';
export const PREVIEW_THUMB_PARAM = 'thumb';
export const PREVIEW_THUMB_VALUE = '1';

// HTTP status of a preview whose token the API refused
export const PREVIEW_EXPIRED_STATUS = 401;
