import { RETICLE_ELLIPSE } from '../capture/quality-check';

// Where the on-screen reticle goes, so it sits exactly on the area the quality check looks at.
// The video fills the screen with object-fit: cover, so the frame is scaled and cropped. Pure

export type Size = { width: number; height: number };

export type ReticleBox = { centerX: number; centerY: number; width: number; height: number };

const HALF = 0.5;
const DIAMETERS_PER_RADIUS = 2;
// The drawn reticle never gets wider than the screen: at most 78% of it and 340px, with the ellipse's ratio.
// It stays centered where the quality check looks
export const RETICLE_MAX_VIEWPORT_FRACTION = 0.78;
export const RETICLE_MAX_WIDTH_PX = 340;
const RETICLE_ASPECT = RETICLE_ELLIPSE.radiusY / RETICLE_ELLIPSE.radiusX;

export const computeReticleBox = (video: Size, container: Size): ReticleBox | null => {
  if (!video.width || !video.height || !container.width || !container.height) return null;
  const scale = Math.max(container.width / video.width, container.height / video.height);
  const offsetX = (container.width - video.width * scale) * HALF;
  const offsetY = (container.height - video.height * scale) * HALF;
  // Both radii are fractions of the frame width (quality-check)
  const frameWidth = video.width * scale;
  const width = Math.min(
    DIAMETERS_PER_RADIUS * RETICLE_ELLIPSE.radiusX * frameWidth,
    container.width * RETICLE_MAX_VIEWPORT_FRACTION,
    RETICLE_MAX_WIDTH_PX,
  );
  return {
    centerX: offsetX + RETICLE_ELLIPSE.centerX * frameWidth,
    centerY: offsetY + RETICLE_ELLIPSE.centerY * video.height * scale,
    width,
    height: width * RETICLE_ASPECT,
  };
};
