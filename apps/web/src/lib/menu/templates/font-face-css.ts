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
