import { readFormText } from '@flavorview/utils/form-errors';
import type { OwnerWifiData, WifiSecurityValue } from '@flavorview/utils/schemas/restaurant-wifi.schema';
import type { UpdateMyRestaurantInput } from '../../../graphql/generated/graphql';
import type { MyRestaurant } from '../restaurant/load-my-restaurant';

export type WifiFormValues = { ssid: string; password: string; security: string; hidden: boolean };

// What the owner sees first: WPA/WPA2 is what almost every router uses
const DEFAULT_SECURITY: WifiSecurityValue = 'WPA';

const CHECKED_VALUE = 'on';

export const WIFI_SECURITY_OPTIONS: { value: WifiSecurityValue; label: string }[] = [
  { value: 'WPA', label: 'WPA/WPA2 (recomendado)' },
  { value: 'WEP', label: 'WEP' },
  { value: 'NONE', label: 'Sin contraseña' },
];

// Visual order of the form: the first field with an error receives the focus
export const WIFI_FIELD_ORDER = ['ssid', 'security', 'password'] as const;

export const WIFI_FIELD_IDS = {
  ssid: 'wifi-ssid',
  password: 'wifi-password',
  passwordToggle: 'wifi-password-toggle',
  passwordField: 'wifi-password-field',
  security: 'wifi-security',
  hidden: 'wifi-hidden',
  preview: 'wifi-qr-preview',
  panel: 'wifi',
} as const;

export const WIFI_REMOVE_FORM_ID = 'wifi-remove-form';

export const readWifiFormValues = (formData: FormData): WifiFormValues => ({
  ssid: readFormText(formData, 'ssid'),
  password: readFormText(formData, 'password'),
  security: readFormText(formData, 'security') || DEFAULT_SECURITY,
  hidden: readFormText(formData, 'hidden') === CHECKED_VALUE,
});

export const toWifiFormValues = (restaurant: MyRestaurant): WifiFormValues => ({
  ssid: restaurant.wifi?.ssid ?? '',
  password: restaurant.wifi?.password ?? '',
  security: restaurant.wifi?.security ?? DEFAULT_SECURITY,
  hidden: restaurant.wifi?.hidden ?? false,
});

// An open network never sends a password, even one typed before switching to "Sin contraseña"
export const toWifiUpdateArgs = (data: OwnerWifiData): UpdateMyRestaurantInput => ({
  wifi: { ...data, password: data.security === 'NONE' ? null : data.password },
});

// Clearing the network name clears the whole Wi-Fi on the API
export const WIFI_REMOVE_ARGS: UpdateMyRestaurantInput = { wifi: null };
