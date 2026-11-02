import frauncesUrl from '@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2?url';
import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import antonUrl from '@fontsource/anton/files/anton-latin-400-normal.woff2?url';
import archivoBlackUrl from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url';
import bricolage500Url from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-500-normal.woff2?url';
import bricolage700Url from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2?url';
import bricolage800Url from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2?url';
import caveat700Url from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url';
import dmSans400Url from '@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2?url';
import dmSans500Url from '@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2?url';
import dmSans700Url from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2?url';
import fredoka600Url from '@fontsource/fredoka/files/fredoka-latin-600-normal.woff2?url';
import fredoka700Url from '@fontsource/fredoka/files/fredoka-latin-700-normal.woff2?url';
import jakarta400Url from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2?url';
import jakarta700Url from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2?url';
import jakarta800Url from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2?url';
import nunito400Url from '@fontsource/nunito/files/nunito-latin-400-normal.woff2?url';
import nunito600Url from '@fontsource/nunito/files/nunito-latin-600-normal.woff2?url';
import nunito700Url from '@fontsource/nunito/files/nunito-latin-700-normal.woff2?url';
import nunito800Url from '@fontsource/nunito/files/nunito-latin-800-normal.woff2?url';
import outfit400Url from '@fontsource/outfit/files/outfit-latin-400-normal.woff2?url';
import outfit600Url from '@fontsource/outfit/files/outfit-latin-600-normal.woff2?url';
import outfit700Url from '@fontsource/outfit/files/outfit-latin-700-normal.woff2?url';
import outfit800Url from '@fontsource/outfit/files/outfit-latin-800-normal.woff2?url';
import type { PublicMenu } from '../menu-view';

// The template the owner picked; 'CLASICA' is also the fallback while a template has no component of its own
export type MenuTemplateKey = PublicMenu['menuTemplate'];

// `weight` is one value ('700') or a range for a variable file ('100 900')
export type FontFace = { family: string; url: string; weight: string; style?: 'normal' | 'italic' };

export const DEFAULT_TEMPLATE_KEY: MenuTemplateKey = 'CLASICA';

const VARIABLE_WEIGHT_RANGE = '100 900';

const FRAUNCES: FontFace = { family: 'Fraunces', url: frauncesUrl, weight: VARIABLE_WEIGHT_RANGE };
const INTER: FontFace = { family: 'Inter', url: interUrl, weight: VARIABLE_WEIGHT_RANGE };

// Latin subset files, self-hosted (fontsource): only the active template's fonts are preloaded and declared
export const TEMPLATE_FONTS: Record<MenuTemplateKey, readonly FontFace[]> = {
  CLASICA: [FRAUNCES, INTER],
  IMPACTO: [{ family: 'Anton', url: antonUrl, weight: '400' }, INTER],
  GALERIA: [INTER],
  RETRO: [{ family: 'Archivo Black', url: archivoBlackUrl, weight: '400' }, INTER],
  FRESCA: [
    { family: 'Fredoka', url: fredoka600Url, weight: '600' },
    { family: 'Fredoka', url: fredoka700Url, weight: '700' },
    { family: 'Nunito', url: nunito400Url, weight: '400' },
    { family: 'Nunito', url: nunito600Url, weight: '600' },
    { family: 'Nunito', url: nunito700Url, weight: '700' },
    { family: 'Nunito', url: nunito800Url, weight: '800' },
  ],
  MOSAICO: [
    { family: 'Outfit', url: outfit400Url, weight: '400' },
    { family: 'Outfit', url: outfit600Url, weight: '600' },
    { family: 'Outfit', url: outfit700Url, weight: '700' },
    { family: 'Outfit', url: outfit800Url, weight: '800' },
  ],
  FEED: [INTER],
  CRISTAL: [
    { family: 'DM Sans', url: dmSans400Url, weight: '400' },
    { family: 'DM Sans', url: dmSans500Url, weight: '500' },
    { family: 'DM Sans', url: dmSans700Url, weight: '700' },
  ],
  MERCADO: [
    { family: 'Bricolage Grotesque', url: bricolage500Url, weight: '500' },
    { family: 'Bricolage Grotesque', url: bricolage700Url, weight: '700' },
    { family: 'Bricolage Grotesque', url: bricolage800Url, weight: '800' },
    { family: 'Caveat', url: caveat700Url, weight: '700' },
  ],
  LATERAL: [
    { family: 'Plus Jakarta Sans', url: jakarta400Url, weight: '400' },
    { family: 'Plus Jakarta Sans', url: jakarta700Url, weight: '700' },
    { family: 'Plus Jakarta Sans', url: jakarta800Url, weight: '800' },
  ],
};

const isTemplateKey = (value: string): value is MenuTemplateKey => Object.hasOwn(TEMPLATE_FONTS, value);

// An unknown value (an API ahead of this web) falls back to Clásica
export const resolveTemplateKey = (value: string | null | undefined): MenuTemplateKey =>
  value != null && isTemplateKey(value) ? value : DEFAULT_TEMPLATE_KEY;
