import type { MenuTemplateKey } from './template-registry';

export type SheetTheme = {
  background: string;
  foreground: string;
  accent: string;
  onAccent: string;
  line: string;
  radius: string;
  buttonRadius: string;
  headingFont: string;
  headingWeight: string;
  headingSize: string;
  headingCase: 'none' | 'uppercase';
  bodyFont: string;
  buttonBorder?: string;
  buttonShadow?: string;
  // The mockup paints the price with the accent, but a light accent (Retro's yellow) or the brand color needs a readable text color
  priceColor: string;
  // Glass panel: the blur applied behind a translucent background, and the near-opaque background used when the browser
  // cannot blur (keeps the text AA)
  backdropBlur?: string;
  fallbackBackground?: string;
  // Page background of the template: the splash paints it behind the logo
  splashBackground: string;
};

// Values of the --s-* variables of each template of docs/design/menu-plantillas/plantillas.html; the mockup's sample brand
// color became var(--brand), and the text on it var(--brand-ink). Typefaces are the ones TEMPLATE_FONTS loads for the template
const BRAND_ACCENT = 'var(--brand)';
const BRAND_ON_ACCENT = 'var(--brand-ink)';
const BRAND_PRICE_COLOR = 'var(--brand-text)';
const DEFAULT_FOREGROUND = '#1B1B1B';
const DEFAULT_LINE = '#E6E1D8';
const DEFAULT_HEADING_SIZE = '22px';
const DEFAULT_RADIUS = '24px';
const DEFAULT_BUTTON_RADIUS = '14px';
const PILL_RADIUS = '99px';
const INTER_FONT = 'Inter, ui-sans-serif, system-ui, sans-serif';

export const SHEET_THEMES: Record<MenuTemplateKey, SheetTheme> = {
  // Today's sheet: cream paper, Fraunces title, brand-colored AR button
  CLASICA: {
    background: '#FBF8F3',
    foreground: '#1F1A16',
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: '#EAE2D6',
    radius: '26px',
    buttonRadius: '9999px',
    headingFont: 'Fraunces, ui-serif, Georgia, serif',
    headingWeight: '600',
    headingSize: '24px',
    headingCase: 'none',
    bodyFont: INTER_FONT,
    buttonShadow: '0 4px 12px rgb(0 0 0 / 0.18)',
    priceColor: '#1F1A16',
    splashBackground: '#FBF8F3',
  },
  IMPACTO: {
    background: '#FFF8EE',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: DEFAULT_RADIUS,
    buttonRadius: DEFAULT_BUTTON_RADIUS,
    headingFont: 'Anton, sans-serif',
    headingWeight: '400',
    headingSize: '30px',
    headingCase: 'uppercase',
    bodyFont: INTER_FONT,
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#FFF8EE',
  },
  GALERIA: {
    background: '#FFFFFF',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: '28px',
    buttonRadius: PILL_RADIUS,
    headingFont: INTER_FONT,
    headingWeight: '700',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: INTER_FONT,
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#F4F5F2',
  },
  RETRO: {
    background: '#FFF3DC',
    foreground: DEFAULT_FOREGROUND,
    accent: '#FFD23F',
    onAccent: '#1C1C1C',
    line: '#1C1C1C',
    radius: '22px',
    buttonRadius: '12px',
    headingFont: "'Archivo Black', sans-serif",
    headingWeight: '400',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: INTER_FONT,
    buttonBorder: '2px solid #1C1C1C',
    buttonShadow: '3px 3px 0 #1C1C1C',
    priceColor: '#1C1C1C',
    splashBackground: '#FFF3DC',
  },
  FRESCA: {
    background: '#FFFDF8',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: '32px',
    buttonRadius: PILL_RADIUS,
    headingFont: 'Fredoka, sans-serif',
    headingWeight: '600',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: 'Nunito, sans-serif',
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#FFFDF8',
  },
  MOSAICO: {
    background: '#FFFFFF',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: '26px',
    buttonRadius: '16px',
    headingFont: 'Outfit, sans-serif',
    headingWeight: '700',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: 'Outfit, sans-serif',
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#F2F0EB',
  },
  FEED: {
    background: '#FFFFFF',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: DEFAULT_RADIUS,
    buttonRadius: '12px',
    headingFont: INTER_FONT,
    headingWeight: '700',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: INTER_FONT,
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#FFFFFF',
  },
  CRISTAL: {
    background: 'rgba(20, 24, 32, 0.82)',
    backdropBlur: 'blur(16px) saturate(1.4)',
    fallbackBackground: 'rgba(20, 24, 32, 0.96)',
    foreground: '#FFFFFF',
    accent: '#FFFFFF',
    onAccent: '#0B1220',
    line: 'rgba(255, 255, 255, 0.18)',
    radius: '28px',
    buttonRadius: PILL_RADIUS,
    headingFont: "'DM Sans', sans-serif",
    headingWeight: '700',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: "'DM Sans', sans-serif",
    priceColor: '#FFFFFF',
    splashBackground: '#1D2430',
  },
  MERCADO: {
    background: '#F7F0E3',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: '#D8C9B1',
    radius: '20px',
    buttonRadius: '10px',
    headingFont: "'Bricolage Grotesque', sans-serif",
    headingWeight: '800',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: "'Bricolage Grotesque', sans-serif",
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#EFE4D2',
  },
  LATERAL: {
    background: '#FFFFFF',
    foreground: DEFAULT_FOREGROUND,
    accent: BRAND_ACCENT,
    onAccent: BRAND_ON_ACCENT,
    line: DEFAULT_LINE,
    radius: DEFAULT_RADIUS,
    buttonRadius: DEFAULT_BUTTON_RADIUS,
    headingFont: "'Plus Jakarta Sans', sans-serif",
    headingWeight: '800',
    headingSize: DEFAULT_HEADING_SIZE,
    headingCase: 'none',
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    priceColor: BRAND_PRICE_COLOR,
    splashBackground: '#FFFFFF',
  },
};

// CSS custom properties the dish sheet reads (`--sheet-*`), set on its container
export const buildSheetThemeStyle = (theme: SheetTheme): string =>
  [
    `--sheet-background:${theme.background}`,
    `--sheet-foreground:${theme.foreground}`,
    `--sheet-accent:${theme.accent}`,
    `--sheet-on-accent:${theme.onAccent}`,
    `--sheet-line:${theme.line}`,
    `--sheet-radius:${theme.radius}`,
    `--sheet-button-radius:${theme.buttonRadius}`,
    `--sheet-heading-font:${theme.headingFont}`,
    `--sheet-heading-weight:${theme.headingWeight}`,
    `--sheet-heading-size:${theme.headingSize}`,
    `--sheet-heading-case:${theme.headingCase}`,
    `--sheet-body-font:${theme.bodyFont}`,
    `--sheet-button-border:${theme.buttonBorder ?? '0'}`,
    `--sheet-button-shadow:${theme.buttonShadow ?? 'none'}`,
    `--sheet-price-color:${theme.priceColor}`,
    `--sheet-backdrop-filter:${theme.backdropBlur ?? 'none'}`,
    `--sheet-background-fallback:${theme.fallbackBackground ?? theme.background}`,
  ].join(';');

// The splash takes the template's page background and title typeface (the logo and the name's size stay as they are)
export const buildSplashThemeStyle = (theme: SheetTheme): string =>
  [
    `--splash-background:${theme.splashBackground}`,
    `--splash-foreground:${theme.foreground}`,
    `--splash-heading-font:${theme.headingFont}`,
    `--splash-heading-weight:${theme.headingWeight}`,
    `--splash-heading-case:${theme.headingCase}`,
  ].join(';');
