import type { WifiSecurity } from '../../../graphql/generated/graphql';

export type WifiNetwork = {
  ssid: string;
  password: string | null;
  security: WifiSecurity;
  hidden: boolean;
};

// `T:` of the standard Wi-Fi QR: an open network is `nopass`
const PAYLOAD_SECURITY: Record<WifiSecurity, string> = { WPA: 'WPA', WEP: 'WEP', NONE: 'nopass' };

// Characters with a meaning in the payload; each is escaped with a backslash (the backslash first)
const SPECIAL_CHARACTERS = /[\\;,:"]/g;

export const escapeWifiValue = (value: string): string => value.replace(SPECIAL_CHARACTERS, (character) => `\\${character}`);

// The string iOS and Android cameras read to join a network: WIFI:T:<type>;S:<ssid>;P:<password>;H:<hidden>;;
export const buildWifiQrPayload = ({ ssid, password, security, hidden }: WifiNetwork): string => {
  const payloadPassword = security === 'NONE' ? '' : escapeWifiValue(password ?? '');
  return `WIFI:T:${PAYLOAD_SECURITY[security]};S:${escapeWifiValue(ssid)};P:${payloadPassword};H:${hidden};;`;
};
