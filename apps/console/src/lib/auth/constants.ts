import type { RoleValue } from '../../../graphql/generated/graphql';

// Cookies the console sets for the browser (never readable by its JavaScript)
export const CONSOLE_COOKIES = {
  ACCESS_TOKEN: 'fv_console_at',
  REFRESH_TOKEN: 'fv_console_rt',
} as const;

export const CONSOLE_ROLE: RoleValue = 'ROOT';

export const CONSOLE_TITLE = 'Consola FlavorView';

// Console copy; the messages every app shares live in @flavorview/auth
export const AUTH_MESSAGES = {
  FORBIDDEN: 'Esta cuenta no tiene acceso a la consola',
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos',
} as const;
