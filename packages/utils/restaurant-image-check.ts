import { formatImageSize, RESTAURANT_IMAGE_SPECS, type RestaurantImageKind } from './restaurant-image-specs';

export type ImageCheck = { level: 'ok' | 'warning'; message: string };

// Photos are rarely cropped to the pixel: a few percent off the ratio still looks right
const ASPECT_TOLERANCE = 0.05;

// Non-blocking advice about an image the owner pasted. undefined when the browser could not read a size (some SVGs)
export const evaluateImageDimensions = (kind: RestaurantImageKind, width: number, height: number): ImageCheck | undefined => {
  if (!(width > 0) || !(height > 0)) return undefined;
  const { minimum, minAspectRatio, maxAspectRatio, wrongShapeMessage } = RESTAURANT_IMAGE_SPECS[kind];
  const aspectRatio = width / height;
  const isTooSmall = width < minimum.width || height < minimum.height;
  const hasWrongShape = aspectRatio < minAspectRatio * (1 - ASPECT_TOLERANCE) || aspectRatio > maxAspectRatio * (1 + ASPECT_TOLERANCE);

  const issues: string[] = [];
  if (isTooSmall) issues.push(`muy pequeña, se verá borrosa. Usa al menos ${minimum.width} × ${minimum.height}`);
  if (hasWrongShape) issues.push(wrongShapeMessage);

  const size = formatImageSize({ width, height });
  if (issues.length === 0) return { level: 'ok', message: `${size} · buena calidad` };
  return { level: 'warning', message: `${size} · ${issues.join('. ')}` };
};
