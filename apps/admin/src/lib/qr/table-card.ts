import { QR_PATHS } from './brand-constants';

// The printable table card: the menu QR alone, or the Wi-Fi QR next to it
export type TableCardMode = 'menu' | 'wifi';

export type TableCardOptions = { mode: TableCardMode; isPasswordShown: boolean };

// Query of the print page: ?wifi=1 adds the Wi-Fi QR, &clave=1 also prints the password. The password itself
// never travels in the URL: the print page reads it from the API
export const TABLE_CARD_PRINT_PARAMS = { WIFI: 'wifi', PASSWORD: 'clave' } as const;

const FLAG_ON = '1';

export const TABLE_CARD_COPY = {
  WIFI_STEP_NUMBER: '1',
  WIFI_STEP: 'Conéctate al Wi-Fi',
  MENU_STEP_NUMBER: '2',
  MENU_STEP: 'Ver el menú',
  NETWORK: 'Red',
  PASSWORD: 'Contraseña',
  WIFI_QR_LABEL: 'Código QR del Wi-Fi',
} as const;

// File name of the full card PNG: `<slug>-menu-wifi.png`
export const TABLE_CARD_FILE_SUFFIX = '-menu-wifi';

export const buildTableCardPrintHref = ({ mode, isPasswordShown }: TableCardOptions): string => {
  if (mode === 'menu') return QR_PATHS.PRINT;
  const params = new URLSearchParams({ [TABLE_CARD_PRINT_PARAMS.WIFI]: FLAG_ON });
  if (isPasswordShown) params.set(TABLE_CARD_PRINT_PARAMS.PASSWORD, FLAG_ON);
  return `${QR_PATHS.PRINT}?${params}`;
};

export const readTableCardOptions = (searchParams: URLSearchParams): TableCardOptions => {
  const mode: TableCardMode = searchParams.get(TABLE_CARD_PRINT_PARAMS.WIFI) === FLAG_ON ? 'wifi' : 'menu';
  return { mode, isPasswordShown: mode === 'wifi' && searchParams.get(TABLE_CARD_PRINT_PARAMS.PASSWORD) === FLAG_ON };
};
