import type { RoleValue } from '../../../graphql/generated/graphql';

// Cookies the owner panel sets for the browser (never readable by its JavaScript)
export const ADMIN_COOKIES = {
  ACCESS_TOKEN: 'fv_admin_at',
  REFRESH_TOKEN: 'fv_admin_rt',
} as const;

export const ADMIN_ROLE: RoleValue = 'OWNER';

export const ADMIN_TITLE = 'FlavorView · Mi restaurante';

// Messages of the API's signIn FORBIDDEN errors (web-be AUTH_MESSAGES)
export const API_BLOCK_MESSAGES = {
  ACCOUNT_INACTIVE: 'User not active',
  RESTAURANT_INACTIVE: 'Restaurant not active',
} as const;

// Owner panel copy; the messages every app shares live in @flavorview/auth
export const AUTH_MESSAGES = {
  FORBIDDEN: 'Esta cuenta no tiene acceso al panel de restaurantes.',
  INVALID_CREDENTIALS: 'El correo o la contraseña no son correctos',
  ACCOUNT_INACTIVE: 'Tu cuenta está desactivada. Contacta a FlavorView.',
  RESTAURANT_INACTIVE: 'Tu restaurante está desactivado. Contacta a FlavorView.',
} as const;
