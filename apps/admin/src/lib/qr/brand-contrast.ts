import { isBrandColor } from '@flavorview/utils/schemas/brand-color';

// WCAG AA for normal text: the restaurant name sits on a white card in the brand color
export const MIN_CONTRAST_RATIO = 4.5;

const HEX_RADIX = 16;
const SRGB_THRESHOLD = 0.03928;
const LUMINANCE_WEIGHTS = { red: 0.2126, green: 0.7152, blue: 0.0722 } as const;
const WHITE_LUMINANCE = 1;
const LUMINANCE_OFFSET = 0.05;
// Two decimals, cut (never rounded up): 4.48 must not read as the 4.5 threshold
const RATIO_DECIMALS = 2;
const RATIO_SCALE = 10 ** RATIO_DECIMALS;

export type BrandContrast = {
  kind: 'default' | 'invalid' | 'ok' | 'low';
  message: string;
};

export const BRAND_CONTRAST_MESSAGES = {
  DEFAULT: 'Sin color propio: se usa el color de FlavorView',
  INVALID: 'Escribe un color como #B4441F',
  LOW: 'Poco contraste: el nombre podría leerse mal',
  OK: 'Buen contraste con el texto blanco',
} as const;

const toLinearChannel = (channel: number): number => {
  const normalized = channel / 255;
  return normalized <= SRGB_THRESHOLD ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
};

const readChannel = (hexColor: string, start: number): number =>
  toLinearChannel(Number.parseInt(hexColor.slice(start, start + 2), HEX_RADIX));

const getRelativeLuminance = (hexColor: string): number =>
  LUMINANCE_WEIGHTS.red * readChannel(hexColor, 1) +
  LUMINANCE_WEIGHTS.green * readChannel(hexColor, 3) +
  LUMINANCE_WEIGHTS.blue * readChannel(hexColor, 5);

// White against the color is the same ratio as the color against white
export const getContrastRatioWithWhite = (hexColor: string): number =>
  (WHITE_LUMINANCE + LUMINANCE_OFFSET) / (getRelativeLuminance(hexColor) + LUMINANCE_OFFSET);

export const formatContrastRatio = (ratio: number): string => (Math.floor(ratio * RATIO_SCALE) / RATIO_SCALE).toFixed(RATIO_DECIMALS);

// Pass/fail compares the unrounded ratio; the label only shows it
export const describeBrandContrast = (typedColor: string): BrandContrast => {
  const color = typedColor.trim();
  if (color === '') return { kind: 'default', message: BRAND_CONTRAST_MESSAGES.DEFAULT };
  if (!isBrandColor(color)) return { kind: 'invalid', message: BRAND_CONTRAST_MESSAGES.INVALID };
  const ratio = getContrastRatioWithWhite(color);
  const label = formatContrastRatio(ratio);
  return ratio >= MIN_CONTRAST_RATIO
    ? { kind: 'ok', message: `${BRAND_CONTRAST_MESSAGES.OK} (${label}:1)` }
    : { kind: 'low', message: `${BRAND_CONTRAST_MESSAGES.LOW} (${label}:1)` };
};
