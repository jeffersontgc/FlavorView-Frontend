import { Resvg } from '@resvg/resvg-js';
import satori, { type Font } from 'satori';
import sharp, { type Sharp } from 'sharp';
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from '../seo/seo-constants';
import { buildShareCardElement, type ShareCardData } from './share-card';
import { CARD_JPEG_QUALITY } from './share-card-constants';

// Draws a share card: satori lays it out as SVG (text as paths, with the given fonts), resvg rasterizes it, and sharp
// encodes a baseline JPEG (every preview client decodes it). Same result on a laptop and on a Vercel Node function: no system fonts, no browser.

const encodeJpeg = (image: Sharp): Promise<Buffer> =>
  image.jpeg({ quality: CARD_JPEG_QUALITY, progressive: false, optimiseCoding: true }).toBuffer();

export const renderShareCard = async (card: ShareCardData, fonts: Font[]): Promise<Buffer> => {
  const svg = await satori(buildShareCardElement(card), { width: SHARE_IMAGE_WIDTH, height: SHARE_IMAGE_HEIGHT, fonts });
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: SHARE_IMAGE_WIDTH },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng();
  return encodeJpeg(sharp(png));
};

// The last resort when drawing failed: a plain card in the brand color (no fonts, no layout, cannot fail on data)
export const renderSolidCard = (brandColor: string): Promise<Buffer> =>
  encodeJpeg(sharp({ create: { width: SHARE_IMAGE_WIDTH, height: SHARE_IMAGE_HEIGHT, channels: 3, background: brandColor } }));
