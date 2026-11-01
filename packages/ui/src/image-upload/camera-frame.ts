import type { Rect, Size } from './crop-math';

// Pure math of the in-app camera: where the 4:3 dish guide sits over the viewfinder, and which pixels of the video
// frame it covers, so the captured photo is exactly what the guide showed

export type GuideInsets = { top: number; right: number; bottom: number; left: number };

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

/**
 * The largest rectangle of `aspectRatio` inside the viewport minus the insets (the floating buttons and the
 * safe areas), centered in the space left
 */
export const getGuideRect = (viewport: Size, aspectRatio: number, insets: GuideInsets): Rect => {
  const availableWidth = Math.max(viewport.width - insets.left - insets.right, 1);
  const availableHeight = Math.max(viewport.height - insets.top - insets.bottom, 1);
  const width = Math.min(availableWidth, availableHeight * aspectRatio);
  const height = width / aspectRatio;
  return {
    x: insets.left + (availableWidth - width) / 2,
    y: insets.top + (availableHeight - height) / 2,
    width,
    height,
  };
};

// The video drawn with object-fit: cover: its scale and the offset of its top-left corner in the viewport
export const getCoverPlacement = (viewport: Size, video: Size): { scale: number; offsetX: number; offsetY: number } => {
  const scale = Math.max(viewport.width / video.width, viewport.height / video.height);
  return {
    scale,
    offsetX: (viewport.width - video.width * scale) / 2,
    offsetY: (viewport.height - video.height * scale) / 2,
  };
};

// The video pixels under the guide (integers, inside the frame): what the shutter keeps
export const mapGuideToVideo = (guide: Rect, viewport: Size, video: Size): Rect => {
  const { scale, offsetX, offsetY } = getCoverPlacement(viewport, video);
  const x = clamp(Math.round((guide.x - offsetX) / scale), 0, video.width - 1);
  const y = clamp(Math.round((guide.y - offsetY) / scale), 0, video.height - 1);
  return {
    x,
    y,
    width: clamp(Math.round(guide.width / scale), 1, video.width - x),
    height: clamp(Math.round(guide.height / scale), 1, video.height - y),
  };
};
