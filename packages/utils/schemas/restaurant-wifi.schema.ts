import { z } from 'astro/zod';

export const WIFI_SECURITIES = ['WPA', 'WEP', 'NONE'] as const;

export type WifiSecurityValue = (typeof WIFI_SECURITIES)[number];

// Same limits as the API (web-be WIFI_LIMITS and COLUMN_LENGTH.WIFI_*)
export const WIFI_LIMITS = {
  SSID_MAX: 32,
  WPA_PASSWORD_MIN: 8,
  PASSWORD_MAX: 63,
  WEP_TEXT_LENGTHS: [5, 13],
  WEP_HEX_LENGTHS: [10, 26],
} as const;

export const WIFI_SCHEMA_MESSAGES = {
  SSID_REQUIRED: 'Escribe el nombre de la red',
  SSID_TOO_LONG: `Máximo ${WIFI_LIMITS.SSID_MAX} caracteres`,
  SECURITY_INVALID: 'Elige el tipo de seguridad',
  WPA_PASSWORD_INVALID: `La contraseña debe tener entre ${WIFI_LIMITS.WPA_PASSWORD_MIN} y ${WIFI_LIMITS.PASSWORD_MAX} caracteres`,
  WEP_PASSWORD_INVALID: 'Una clave WEP tiene 5 o 13 caracteres, o 10 o 26 dígitos hexadecimales (0-9, A-F)',
} as const;

const HEX_PATTERN = /^[0-9A-Fa-f]+$/;

const isValidWepKey = (password: string): boolean =>
  (WIFI_LIMITS.WEP_TEXT_LENGTHS as readonly number[]).includes(password.length) ||
  ((WIFI_LIMITS.WEP_HEX_LENGTHS as readonly number[]).includes(password.length) && HEX_PATTERN.test(password));

const isValidWpaPassword = (password: string): boolean =>
  password.length >= WIFI_LIMITS.WPA_PASSWORD_MIN && password.length <= WIFI_LIMITS.PASSWORD_MAX;

type WifiPasswordFields = { security: WifiSecurityValue; password: string };

// An open network ignores the password (the form hides it); the others need one their security accepts
const checkPasswordForSecurity = ({ security, password }: WifiPasswordFields, context: z.RefinementCtx): void => {
  if (security === 'WPA' && !isValidWpaPassword(password)) {
    context.addIssue({ code: 'custom', path: ['password'], message: WIFI_SCHEMA_MESSAGES.WPA_PASSWORD_INVALID });
  }
  if (security === 'WEP' && !isValidWepKey(password)) {
    context.addIssue({ code: 'custom', path: ['password'], message: WIFI_SCHEMA_MESSAGES.WEP_PASSWORD_INVALID });
  }
};

// Spaces are part of a network name or password: neither is trimmed
export const ownerWifiSchema = z
  .object({
    ssid: z
      .string({ error: WIFI_SCHEMA_MESSAGES.SSID_REQUIRED })
      .min(1, { error: WIFI_SCHEMA_MESSAGES.SSID_REQUIRED })
      .max(WIFI_LIMITS.SSID_MAX, { error: WIFI_SCHEMA_MESSAGES.SSID_TOO_LONG }),
    password: z.string(),
    security: z.enum(WIFI_SECURITIES, { error: WIFI_SCHEMA_MESSAGES.SECURITY_INVALID }),
    hidden: z.boolean(),
  })
  .superRefine(checkPasswordForSecurity);

export type OwnerWifiData = z.output<typeof ownerWifiSchema>;
