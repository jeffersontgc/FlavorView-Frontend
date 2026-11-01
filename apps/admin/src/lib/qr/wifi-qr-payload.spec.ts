import { describe, expect, it } from 'vitest';
import { buildWifiQrPayload, escapeWifiValue } from './wifi-qr-payload';

describe('escapeWifiValue', () => {
  it.each([
    ['plain', 'plain'],
    ['a;b', 'a\\;b'],
    ['a,b', 'a\\,b'],
    ['a:b', 'a\\:b'],
    ['a"b', 'a\\"b'],
    ['a\\b', 'a\\\\b'],
    // The backslash is escaped once, never the backslashes added for the other characters
    ['\\;', '\\\\\\;'],
    ['Café Ñandú 5G', 'Café Ñandú 5G'],
  ])('escapes %j as %j', (raw, escaped) => {
    expect(escapeWifiValue(raw)).toBe(escaped);
  });
});

describe('buildWifiQrPayload', () => {
  it('builds a WPA network', () => {
    expect(buildWifiQrPayload({ ssid: 'Clientes', password: 'sol12345', security: 'WPA', hidden: false })).toBe(
      'WIFI:T:WPA;S:Clientes;P:sol12345;H:false;;',
    );
  });

  it('builds a WEP network', () => {
    expect(buildWifiQrPayload({ ssid: 'Viejo', password: '0123456789', security: 'WEP', hidden: false })).toBe(
      'WIFI:T:WEP;S:Viejo;P:0123456789;H:false;;',
    );
  });

  it('builds an open network as nopass, with no password even if one was left', () => {
    expect(buildWifiQrPayload({ ssid: 'Libre', password: 'olvidada', security: 'NONE', hidden: false })).toBe(
      'WIFI:T:nopass;S:Libre;P:;H:false;;',
    );
    expect(buildWifiQrPayload({ ssid: 'Libre', password: null, security: 'NONE', hidden: false })).toBe(
      'WIFI:T:nopass;S:Libre;P:;H:false;;',
    );
  });

  it('marks a hidden network', () => {
    expect(buildWifiQrPayload({ ssid: 'Oculta', password: 'sol12345', security: 'WPA', hidden: true })).toBe(
      'WIFI:T:WPA;S:Oculta;P:sol12345;H:true;;',
    );
  });

  it('escapes every special character in the network name and the password', () => {
    expect(
      buildWifiQrPayload({ ssid: 'La "Terraza"; 2:a,b\\', password: 'p;a:s,s"w\\o rd', security: 'WPA', hidden: false }),
    ).toBe('WIFI:T:WPA;S:La \\"Terraza\\"\\; 2\\:a\\,b\\\\;P:p\\;a\\:s\\,s\\"w\\\\o rd;H:false;;');
  });
});
