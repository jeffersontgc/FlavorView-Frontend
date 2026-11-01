import sharp from 'sharp';
import { getStorageBaseUrl } from '../images/image-env';
import { fetchImageSafely, type ImageFetchResult } from '../images/image-fetch';
import { CARD_PHOTO_MAX_BYTES, CARD_PHOTO_MAX_PIXELS, CARD_PHOTO_MAX_REDIRECTS, CARD_PHOTO_TIMEOUT_MS, PHOTO_JPEG_QUALITY } from './share-card-constants';

// Photos of a share card: downloaded through the menu images' SSRF-safe fetch (public https hosts or our storage only,
// image types only, size and time limits), then cut to the exact area they fill on the card. Any failure (blocked,
// slow, not an image, unreadable) gives null and the card uses the brand color instead.

export type PhotoSize = { width: number; height: number };
// Photos are JPEG; the logo keeps its transparency as PNG
export type PhotoFormat = 'jpeg' | 'png';
export type PhotoFetcher = (src: string) => Promise<ImageFetchResult>;

const FETCH_LIMITS = { maxBytes: CARD_PHOTO_MAX_BYTES, timeoutMs: CARD_PHOTO_TIMEOUT_MS, maxRedirects: CARD_PHOTO_MAX_REDIRECTS };

export const fetchCardPhoto: PhotoFetcher = (src) => fetchImageSafely(src, getStorageBaseUrl(), FETCH_LIMITS);

const toDataUrl = (bytes: Buffer, format: PhotoFormat): string => `data:image/${format};base64,${bytes.toString('base64')}`;

const cutPhoto = (bytes: Buffer, size: PhotoSize, format: PhotoFormat): Promise<Buffer> => {
  // rotate(): phone photos carry their orientation in EXIF
  const cut = sharp(bytes, { limitInputPixels: CARD_PHOTO_MAX_PIXELS }).rotate().resize(size.width, size.height, { fit: 'cover' });
  return format === 'png' ? cut.png().toBuffer() : cut.jpeg({ quality: PHOTO_JPEG_QUALITY }).toBuffer();
};

export const prepareCardPhoto = async (
  src: string | null,
  size: PhotoSize,
  format: PhotoFormat,
  fetchPhoto: PhotoFetcher = fetchCardPhoto,
): Promise<string | null> => {
  if (!src) return null;
  try {
    const download = await fetchPhoto(src);
    if (download.kind !== 'image') {
      console.warn(`Share card photo skipped (${download.reason}): ${src}`);
      return null;
    }
    return toDataUrl(await cutPhoto(download.bytes, size, format), format);
  } catch (error) {
    console.warn(`Share card photo unreadable: ${src}`, error);
    return null;
  }
};
