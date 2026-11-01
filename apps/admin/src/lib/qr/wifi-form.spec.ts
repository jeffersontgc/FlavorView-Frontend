import { describe, expect, it } from 'vitest';
import { ownerWifiSchema, WIFI_SCHEMA_MESSAGES } from '@flavorview/utils/schemas/restaurant-wifi.schema';
import { buildTableCardPrintHref, readTableCardOptions } from './table-card';
import { readWifiFormValues, toWifiUpdateArgs } from './wifi-form';

const formWith = (fields: Record<string, string>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => formData.append(name, value));
  return formData;
};

const passwordErrorOf = (security: string, password: string): string | undefined =>
  ownerWifiSchema
    .safeParse(readWifiFormValues(formWith({ ssid: 'Clientes', security, password })))
    .error?.issues.find(({ path }) => path[0] === 'password')?.message;

describe('Wi-Fi form → schema', () => {
  it('reads the network, keeping spaces, with the hidden switch', () => {
    const values = readWifiFormValues(formWith({ ssid: ' Clientes 5G ', password: 'sol 12345', security: 'WPA', hidden: 'on' }));

    expect(ownerWifiSchema.parse(values)).toEqual({ ssid: ' Clientes 5G ', password: 'sol 12345', security: 'WPA', hidden: true });
  });

  it('checks the password against the security, like the API', () => {
    expect(passwordErrorOf('WPA', '1234567')).toBe(WIFI_SCHEMA_MESSAGES.WPA_PASSWORD_INVALID);
    expect(passwordErrorOf('WPA', '12345678')).toBeUndefined();
    expect(passwordErrorOf('WEP', 'abcdef')).toBe(WIFI_SCHEMA_MESSAGES.WEP_PASSWORD_INVALID);
    expect(passwordErrorOf('WEP', '0123456789')).toBeUndefined();
    expect(passwordErrorOf('NONE', '')).toBeUndefined();
  });

  it('requires a network name of at most 32 characters', () => {
    expect(ownerWifiSchema.safeParse(readWifiFormValues(formWith({ ssid: '', security: 'NONE' }))).success).toBe(false);
    expect(ownerWifiSchema.safeParse(readWifiFormValues(formWith({ ssid: 'S'.repeat(33), security: 'NONE' }))).success).toBe(false);
  });

  it('never sends the password of an open network', () => {
    expect(toWifiUpdateArgs({ ssid: 'Libre', password: 'olvidada', security: 'NONE', hidden: false })).toEqual({
      wifi: { ssid: 'Libre', password: null, security: 'NONE', hidden: false },
    });
  });
});

describe('table card print link', () => {
  it('prints the menu card by default and passes the Wi-Fi choice as flags (never the password)', () => {
    expect(buildTableCardPrintHref({ mode: 'menu', isPasswordShown: true })).toBe('/qr/imprimir');
    expect(buildTableCardPrintHref({ mode: 'wifi', isPasswordShown: false })).toBe('/qr/imprimir?wifi=1');
    expect(buildTableCardPrintHref({ mode: 'wifi', isPasswordShown: true })).toBe('/qr/imprimir?wifi=1&clave=1');
  });

  it('reads the flags back on the print page', () => {
    expect(readTableCardOptions(new URLSearchParams('wifi=1&clave=1'))).toEqual({ mode: 'wifi', isPasswordShown: true });
    expect(readTableCardOptions(new URLSearchParams('clave=1'))).toEqual({ mode: 'menu', isPasswordShown: false });
  });
});
