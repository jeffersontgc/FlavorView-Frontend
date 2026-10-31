import type { RoleValue } from '../../../graphql/generated/graphql';

// Cookies the console sets for the browser (never readable by its JavaScript)
export const CONSOLE_COOKIES = {
  ACCESS_TOKEN: 'fv_console_at',
  REFRESH_TOKEN: 'fv_console_rt',
} as const;

// Cookies the API answers with on signIn / refreshSession
export const API_COOKIES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export const CONSOLE_ROLE: RoleValue = 'ROOT';

export const HOME_PATH = '/';
export const LOGIN_PATH = '/login';
export const NEXT_PARAM = 'next';
export const LOGIN_ERROR_PARAM = 'error';
export const FORBIDDEN_LOGIN_ERROR = 'forbidden';

export const NO_STORE = 'no-store';

export const AUTH_MESSAGES = {
  FORBIDDEN: 'Esta cuenta no tiene acceso a la consola',
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos',
  TOO_MANY_ATTEMPTS: 'Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.',
  INVALID_REQUEST: 'No se pudo leer el formulario. Inténtalo de nuevo.',
  SIGN_IN_FAILED: 'No se pudo iniciar sesión. Inténtalo de nuevo.',
  SIGN_OUT_FAILED: 'Se cerró la sesión en este navegador, pero no se pudo confirmar con el servidor.',
  SESSION_CHECK_FAILED: 'No se pudo verificar tu sesión. Inténtalo de nuevo en unos segundos.',
  INVALID_EMAIL: 'Ingresa un correo válido',
  MISSING_PASSWORD: 'Ingresa tu contraseña',
  PASSWORD_TOO_LONG: 'La contraseña no puede superar 72 caracteres',
} as const;

// bcrypt in the API only reads the first 72 bytes and refuses longer input
export const PASSWORD_MAX_LENGTH = 72;

// Upper bound for the `next` path a login form posts back (a URL, not free text)
export const NEXT_PATH_MAX_LENGTH = 2048;
