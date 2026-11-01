// Suggested brand colors of the owner panel (the user's choice)
export const BRAND_SWATCHES = [
  { color: '#B4441F', label: 'Terracota' },
  { color: '#1F4E5F', label: 'Azul petróleo' },
  { color: '#2F6B3A', label: 'Verde bosque' },
  { color: '#7A2E52', label: 'Ciruela' },
  { color: '#1F1A16', label: 'Carbón' },
] as const;

// The color picker needs a valid value even when the owner has not chosen a color yet
export const PICKER_FALLBACK_COLOR = '#B4441F';

export const BRAND_FIELD_IDS = {
  color: 'brand-color',
  picker: 'brand-color-picker',
  contrast: 'brand-contrast',
  logoUrl: 'brand-logo-url',
  logoError: 'brand-logo-error',
} as const;

export const QR_PAGE_IDS = {
  preview: 'qr-preview',
  status: 'qr-status',
  // The "Menú + Wi-Fi" card of the page
  cardWifiQr: 'qr-card-wifi',
  cardMenuQr: 'qr-card-menu',
  showPassword: 'qr-card-show-password',
} as const;

export const PRINT_QR_ID = 'qr-print';

export const PRINT_CARD_QR_IDS = { wifi: 'qr-print-wifi', menu: 'qr-print-menu' } as const;

export const QR_PATHS = { PAGE: '/qr', PRINT: '/qr/imprimir' } as const;

export const LOGO_ERROR_MESSAGE =
  'No se pudo cargar el logo. Revisa el enlace o que su sitio permita usarlo. El QR queda sin logo.';


// The card of the page: 196px QR + 22px padding on each side = the 240px card of the mockup
export const QR_PREVIEW_SIZE = 196;

export const BRAND_RESET_FORM_ID = 'brand-reset-form';

export const SLUG_DIALOG_ID = 'slug-confirm';
export const SLUG_CONFIRM_CHECKBOX_ID = 'slug-confirm-checkbox';
