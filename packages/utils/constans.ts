export const API_ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'BAD_REQUEST',
  'NOT_FOUND',
  'CONFLICT',
  'TOO_MANY_REQUESTS',
  'INTERNAL_SERVER_ERROR',
  'NETWORK_ERROR',
] as const;

export const DEFAULT_ERROR_CODE = 'INTERNAL_SERVER_ERROR';
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
export const NETWORK_ERROR_MESSAGE = 'No se pudo conectar con el servidor';
export const UNEXPECTED_ERROR_MESSAGE = 'Respuesta inesperada del servidor';

export const LOCALE = 'es-NI';
