import frauncesSemiBoldExtUrl from '@fontsource/fraunces/files/fraunces-latin-ext-600-normal.woff?inline';
import frauncesSemiBoldUrl from '@fontsource/fraunces/files/fraunces-latin-600-normal.woff?inline';
import interMediumExtUrl from '@fontsource/inter/files/inter-latin-ext-500-normal.woff?inline';
import interMediumUrl from '@fontsource/inter/files/inter-latin-500-normal.woff?inline';
import interSemiBoldExtUrl from '@fontsource/inter/files/inter-latin-ext-600-normal.woff?inline';
import interSemiBoldUrl from '@fontsource/inter/files/inter-latin-600-normal.woff?inline';
import type { Font } from 'satori';
import { CARD_FONT_DISPLAY, CARD_FONT_TEXT } from './share-card-constants';

// The menu's own typefaces (fontsource, self-hosted), inlined into the server bundle at build time: the cards never
// fetch a font, and the files travel with the function on Vercel. Static weights in WOFF, the formats satori reads
// (the page itself uses the variable WOFF2 files, which satori cannot draw)

const DATA_URL_SEPARATOR = ',';

const decodeDataUrl = (dataUrl: string): Buffer =>
  Buffer.from(dataUrl.slice(dataUrl.indexOf(DATA_URL_SEPARATOR) + 1), 'base64');

let fonts: Font[] | undefined;

// Latin first, then Latin Extended: satori takes each glyph from the first font of the family that has it
export const getShareCardFonts = (): Font[] => {
  fonts ??= [
    { name: CARD_FONT_DISPLAY, weight: 600, style: 'normal', data: decodeDataUrl(frauncesSemiBoldUrl) },
    { name: CARD_FONT_DISPLAY, weight: 600, style: 'normal', data: decodeDataUrl(frauncesSemiBoldExtUrl) },
    { name: CARD_FONT_TEXT, weight: 500, style: 'normal', data: decodeDataUrl(interMediumUrl) },
    { name: CARD_FONT_TEXT, weight: 500, style: 'normal', data: decodeDataUrl(interMediumExtUrl) },
    { name: CARD_FONT_TEXT, weight: 600, style: 'normal', data: decodeDataUrl(interSemiBoldUrl) },
    { name: CARD_FONT_TEXT, weight: 600, style: 'normal', data: decodeDataUrl(interSemiBoldExtUrl) },
  ];
  return fonts;
};
