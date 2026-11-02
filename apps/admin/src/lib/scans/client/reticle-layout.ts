import { RETICLE_ELLIPSE } from '../capture/quality-check';

// Where the on-screen guide and plate outline go, so they sit exactly on the area the quality check looks at.
// The video fills the screen with object-fit: cover, so the frame is scaled and cropped. Pure

export type Size = { width: number; height: number };

export type ReticleBox = { centerX: number; centerY: number; width: number; height: number };

// An ellipse in analysis-frame fractions: centers of the width/height, both radii of the width
export type FrameEllipse = { centerX: number; centerY: number; radiusX: number; radiusY: number };

// Moves and stretches an element laid out on one box so it covers another (transform only, no layout)
export type OutlineTransform = { translateX: number; translateY: number; scaleX: number; scaleY: number };

const HALF = 0.5;
const DIAMETERS_PER_RADIUS = 2;
// The drawn reticle never gets wider than the screen: at most 78% of it and 340px, with the ellipse's ratio.
// It stays centered where the quality check looks
export const RETICLE_MAX_VIEWPORT_FRACTION = 0.78;
export const RETICLE_MAX_WIDTH_PX = 340;
const RETICLE_ASPECT = RETICLE_ELLIPSE.radiusY / RETICLE_ELLIPSE.radiusX;

// Same object-fit: cover math the browser uses for the video, applied to an ellipse of the frame
export const mapEllipseToScreen = (video: Size, container: Size, ellipse: FrameEllipse): ReticleBox | null => {
  if (!video.width || !video.height || !container.width || !container.height) return null;
  const scale = Math.max(container.width / video.width, container.height / video.height);
  const frameWidth = video.width * scale;
  const frameHeight = video.height * scale;
  return {
    centerX: (container.width - frameWidth) * HALF + ellipse.centerX * frameWidth,
    centerY: (container.height - frameHeight) * HALF + ellipse.centerY * frameHeight,
    width: DIAMETERS_PER_RADIUS * ellipse.radiusX * frameWidth,
    height: DIAMETERS_PER_RADIUS * ellipse.radiusY * frameWidth,
  };
};

export const computeReticleBox = (video: Size, container: Size): ReticleBox | null => {
  const box = mapEllipseToScreen(video, container, RETICLE_ELLIPSE);
  if (!box) return null;
  const width = Math.min(box.width, container.width * RETICLE_MAX_VIEWPORT_FRACTION, RETICLE_MAX_WIDTH_PX);
  return { ...box, width, height: width * RETICLE_ASPECT };
};

export const getOutlineTransform = (from: ReticleBox, to: ReticleBox): OutlineTransform => ({
  translateX: to.centerX - from.centerX,
  translateY: to.centerY - from.centerY,
  scaleX: from.width ? to.width / from.width : 1,
  scaleY: from.height ? to.height / from.height : 1,
});
