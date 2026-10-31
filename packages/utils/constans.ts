export const API_ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'BAD_REQUEST',
  'NOT_FOUND',
  'CONFLICT',
  'TOO_MANY_REQUESTS',
  'INTERNAL_SERVER_ERROR',
  'NETWORK_ERROR',
  // Domain codes of the dish scans (web-be DISH_SCAN_ERROR_CODES)
  'AR_INACTIVE',
  'AR_LIMIT_REACHED',
  'DISH_SCAN_LIMIT',
  'NOT_ENOUGH_PHOTOS',
  'DISH_SCAN_NOT_SUBMITTABLE',
  'DISH_SCAN_NOT_READY',
  'DISH_SCAN_NOT_DISCARDABLE',
  // Public menu of a restaurant that exists but is switched off (web-be MENU_ERROR_CODES)
  'MENU_UNAVAILABLE',
] as const;

export const DEFAULT_ERROR_CODE = 'INTERNAL_SERVER_ERROR';
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
export const NETWORK_ERROR_MESSAGE = 'No se pudo conectar con el servidor';
export const UNEXPECTED_ERROR_MESSAGE = 'Respuesta inesperada del servidor';

export const LOCALE = 'es-NI';
