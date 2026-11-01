import { getImage } from 'astro:assets';
import { MENU_IMAGE_FORMATS, MENU_IMAGE_PRESETS, type MenuImagePresetName } from '../constants';
import { getImageSigningKey, getStorageBaseUrl } from './image-env';
import { signImageUrl } from './image-signature';
import { classifyImageSource } from './image-source-policy';

// The <picture> data of a menu image: resized AVIF and WebP candidates through Astro's image service (sharp), served
// by the image endpoint (image-endpoint.ts). An URL the server must not download (see image-source-policy.ts) keeps
// the original image, and so does anything that goes wrong here: a menu never breaks over a photo.

export type MenuImageSource = { type: string; srcset: string };

export type MenuImage = {
  src: string;
  srcset?: string;
  sizes?: string;
  // <source> elements, before the <img>: the formats better than the <img> one
  sources: MenuImageSource[];
  width: number;
  height: number;
};

type SrcSetCandidate = { url: string; descriptor?: string };

const buildSignedSrcSet = (candidates: SrcSetCandidate[], key: Buffer): string =>
  candidates.map(({ url, descriptor }) => `${signImageUrl(url, key)} ${descriptor ?? ''}`.trim()).join(', ');

// One square PNG cut from the logo (home screen and touch icons), signed for the image endpoint; null when the server
// must not download that URL or the image cannot be prepared (the caller then falls back to the site icon)
export const getMenuIconUrl = async (src: string, size: number): Promise<string | null> => {
  if (!classifyImageSource(src, getStorageBaseUrl())) return null;
  try {
    const icon = await getImage({ src, width: size, height: size, format: 'png', fit: 'cover' });
    return signImageUrl(icon.src, getImageSigningKey());
  } catch (error) {
    console.error('A menu icon could not be prepared; the site icon is used', error);
    return null;
  }
};

export const getMenuImage = async (src: string, presetName: MenuImagePresetName): Promise<MenuImage> => {
  const { width, height, widths, sizes } = MENU_IMAGE_PRESETS[presetName];
  const original: MenuImage = { src, sources: [], width, height };
  if (!classifyImageSource(src, getStorageBaseUrl())) return original;

  try {
    const key = getImageSigningKey();
    const variants = await Promise.all(
      MENU_IMAGE_FORMATS.map(async (format) => ({
        type: `image/${format}`,
        image: await getImage({ src, width, height, widths: [...widths], sizes, format, fit: 'cover' }),
      })),
    );
    const imgVariant = variants.at(-1);
    if (!imgVariant) return original;
    return {
      src: signImageUrl(imgVariant.image.src, key),
      srcset: buildSignedSrcSet(imgVariant.image.srcSet.values, key),
      sizes,
      sources: variants.slice(0, -1).map(({ type, image }) => ({ type, srcset: buildSignedSrcSet(image.srcSet.values, key) })),
      width,
      height,
    };
  } catch (error) {
    console.error('A menu image could not be prepared; the original is used', error);
    return original;
  }
};
