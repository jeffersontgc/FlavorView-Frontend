import type { Locale } from '../../i18n/locales';
import type { FontFace } from './template-registry';

// Latin subset: the fontsource latin files only hold these characters
const LATIN_UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

// A weight range means a variable font file
const isVariableWeight = (weight: string): boolean => weight.includes(' ');

const buildFontFaceRule = ({ family, url, weight, style = 'normal' }: FontFace): string => {
  const format = isVariableWeight(weight) ? 'woff2-variations' : 'woff2';
  return `@font-face{font-family:"${family}";font-style:${style};font-display:swap;font-weight:${weight};src:url("${url}") format("${format}");unicode-range:${LATIN_UNICODE_RANGE}}`;
};

export const buildFontFaceCss = (fonts: readonly FontFace[]): string => fonts.map(buildFontFaceRule).join('');

// The template fonts are Latin subsets: Cyrillic and Chinese glyphs fall back per language. Each family also gets a
// @font-face for that script made of local fonts only (nothing is downloaded), so the fallback is the one the spec names
const CYRILLIC_UNICODE_RANGE = 'U+0400-04FF, U+0500-052F, U+2DE0-2DFF, U+A640-A69F';
const CJK_UNICODE_RANGE = 'U+2E80-2FFF, U+3000-303F, U+3400-4DBF, U+4E00-9FFF, U+FF00-FFEF';
const CYRILLIC_LOCAL_FONTS = ['Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial'];
const CHINESE_LOCAL_FONTS = ['PingFang SC', 'Noto Sans SC', 'Microsoft YaHei'];

type ScriptFallback = { unicodeRange: string; localFonts: readonly string[] };

const SCRIPT_FALLBACKS: Partial<Record<Locale, ScriptFallback>> = {
  ru: { unicodeRange: CYRILLIC_UNICODE_RANGE, localFonts: CYRILLIC_LOCAL_FONTS },
  zh: { unicodeRange: CJK_UNICODE_RANGE, localFonts: CHINESE_LOCAL_FONTS },
};

const buildFallbackRule = (family: string, { unicodeRange, localFonts }: ScriptFallback): string => {
  const sources = localFonts.map((font) => `local("${font}")`).join(',');
  return `@font-face{font-family:"${family}";font-weight:100 900;src:${sources};unicode-range:${unicodeRange}}`;
};

export const buildLocaleFallbackCss = (fonts: readonly FontFace[], locale: Locale): string => {
  const fallback = SCRIPT_FALLBACKS[locale];
  if (!fallback) return '';
  const families = [...new Set(fonts.map(({ family }) => family))];
  return families.map((family) => buildFallbackRule(family, fallback)).join('');
};
