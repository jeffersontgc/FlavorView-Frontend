import { toSourceRect, type Rect, type Size } from './crop-math';

// Below this the photo loses visible detail; above it the file grows fast for no visible gain
const ENCODE_QUALITY = 0.85;
const WEBP_TYPE = 'image/webp';
const JPEG_TYPE = 'image/jpeg';

export type EncodedImage = { blob: Blob; fileName: string };

// Decodes a picked file; the browser applies its EXIF orientation, so naturalWidth/Height are the upright size
export const loadImageFile = (file: Blob): Promise<{ image: HTMLImageElement; release: () => void }> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';
    image.addEventListener('load', () => resolve({ image, release: () => URL.revokeObjectURL(objectUrl) }), { once: true });
    image.addEventListener(
      'error',
      () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Image could not be decoded'));
      },
      { once: true },
    );
    image.src = objectUrl;
  });

const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, ENCODE_QUALITY));

/**
 * Draws the crop at exactly the target size and encodes it: WebP, or JPEG where the browser cannot encode WebP
 * (it then silently returns a PNG, which is detected by its type)
 */
export const encodeCrop = async (image: CanvasImageSource, sourceSize: Size, crop: Rect, target: Size): Promise<EncodedImage> => {
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  const source = toSourceRect(crop, sourceSize);
  context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, target.width, target.height);
  const webp = await toBlob(canvas, WEBP_TYPE);
  if (webp?.type === WEBP_TYPE) return { blob: webp, fileName: 'image.webp' };
  const jpeg = await toBlob(canvas, JPEG_TYPE);
  if (!jpeg) throw new Error('The crop could not be encoded');
  return { blob: jpeg, fileName: 'image.jpg' };
};
