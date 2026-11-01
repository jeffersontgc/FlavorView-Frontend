import { formatImageSize, RESTAURANT_IMAGE_SPECS, type RestaurantImageKind } from './restaurant-image-specs';

export type ImageCheck = { level: 'ok' | 'warning'; message: string };

// Photos are rarely cropped to the pixel: a few percent off the ratio still looks right
const ASPECT_TOLERANCE = 0.05;

const UPLOAD_ADVICE = 'Sube la foto para guardarla en el tamaño exacto';

/**
 * Non-blocking advice about an image the owner linked instead of uploading: only the exact size is "ok".
 * undefined when the browser could not read a size (some SVGs)
 */
export const evaluateImageDimensions = (kind: RestaurantImageKind, width: number, height: number): ImageCheck | undefined => {
  if (!(width > 0) || !(height > 0)) return undefined;
  const { size: target, wrongShapeMessage } = RESTAURANT_IMAGE_SPECS[kind];
  const size = formatImageSize({ width, height });
  if (width === target.width && height === target.height) return { level: 'ok', message: `${size} · tamaño exacto` };

  const targetRatio = target.width / target.height;
  const hasWrongShape = Math.abs(width / height - targetRatio) > targetRatio * ASPECT_TOLERANCE;
  const isSmaller = width < target.width || height < target.height;
  const issues = [
    hasWrongShape && wrongShapeMessage,
    isSmaller ? `Es más pequeña que ${formatImageSize(target)}: se verá borrosa` : 'Es más grande de lo necesario: tarda más en cargar',
    UPLOAD_ADVICE,
  ].filter(Boolean);
  return { level: 'warning', message: `${size} · ${issues.join('. ')}` };
};
