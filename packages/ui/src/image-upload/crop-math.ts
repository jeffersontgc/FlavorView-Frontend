// Pure math of the crop step. The crop is a rectangle of the source photo with the target's aspect ratio, kept
// as its center and a zoom (1 = the largest rectangle that fits), so it does not depend on the frame's pixel size

export type Size = { width: number; height: number };

export type Rect = { x: number; y: number; width: number; height: number };

export type CropState = { centerX: number; centerY: number; zoom: number };

// A point of the frame, as a fraction of its width and height (0.5, 0.5 is its center)
export type FramePoint = { x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

const FRAME_CENTER: FramePoint = { x: 0.5, y: 0.5 };

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export const clampZoom = (zoom: number): number => clamp(Number.isFinite(zoom) ? zoom : MIN_ZOOM, MIN_ZOOM, MAX_ZOOM);

// The largest rectangle of `aspectRatio` (width / height) inside the source: what zoom 1 shows
export const getFullCropSize = (source: Size, aspectRatio: number): Size =>
  source.width / source.height > aspectRatio
    ? { width: source.height * aspectRatio, height: source.height }
    : { width: source.width, height: source.width / aspectRatio };

// The source rectangle the frame shows, always inside the photo
export const getCropRect = (source: Size, aspectRatio: number, state: CropState): Rect => {
  const full = getFullCropSize(source, aspectRatio);
  const zoom = clampZoom(state.zoom);
  const width = full.width / zoom;
  const height = full.height / zoom;
  return {
    x: clamp(state.centerX - width / 2, 0, source.width - width),
    y: clamp(state.centerY - height / 2, 0, source.height - height),
    width,
    height,
  };
};

const toState = (rect: Rect, zoom: number): CropState => ({
  centerX: rect.x + rect.width / 2,
  centerY: rect.y + rect.height / 2,
  zoom,
});

// The same crop, moved back inside the photo (a pan past the edge stops at it)
export const clampCropState = (source: Size, aspectRatio: number, state: CropState): CropState => {
  const zoom = clampZoom(state.zoom);
  return toState(getCropRect(source, aspectRatio, { ...state, zoom }), zoom);
};

export const createCenteredCrop = (source: Size, aspectRatio: number): CropState =>
  clampCropState(source, aspectRatio, { centerX: source.width / 2, centerY: source.height / 2, zoom: MIN_ZOOM });

// Dragging the photo by (deltaX, deltaY) screen pixels moves the crop the other way; `frameWidth` is the frame's width on screen
export const panCrop = (
  source: Size,
  aspectRatio: number,
  state: CropState,
  delta: { x: number; y: number },
  frameWidth: number,
): CropState => {
  const rect = getCropRect(source, aspectRatio, state);
  const sourcePixelsPerScreenPixel = rect.width / frameWidth;
  return clampCropState(source, aspectRatio, {
    ...state,
    centerX: rect.x + rect.width / 2 - delta.x * sourcePixelsPerScreenPixel,
    centerY: rect.y + rect.height / 2 - delta.y * sourcePixelsPerScreenPixel,
  });
};

// Zooms keeping the photo point under `focus` (the pinch center, the pointer) where it is; the slider zooms on the center
export const zoomCrop = (
  source: Size,
  aspectRatio: number,
  state: CropState,
  nextZoom: number,
  focus: FramePoint = FRAME_CENTER,
): CropState => {
  const rect = getCropRect(source, aspectRatio, state);
  const zoom = clampZoom(nextZoom);
  const full = getFullCropSize(source, aspectRatio);
  const width = full.width / zoom;
  const height = full.height / zoom;
  const focusX = rect.x + focus.x * rect.width;
  const focusY = rect.y + focus.y * rect.height;
  return clampCropState(source, aspectRatio, {
    centerX: focusX - focus.x * width + width / 2,
    centerY: focusY - focus.y * height + height / 2,
    zoom,
  });
};

// How the photo is drawn behind a frame `frameWidth` pixels wide: scale and offset of its top-left corner
export const getImageTransform = (rect: Rect, frameWidth: number): { scale: number; translateX: number; translateY: number } => {
  const scale = frameWidth / rect.width;
  return { scale, translateX: -rect.x * scale, translateY: -rect.y * scale };
};

// Fewer photo pixels than the stored size: it is scaled up and looks soft on large screens (still allowed)
export const isLowResolutionCrop = (rect: Rect, target: Size): boolean =>
  Math.round(rect.width) < target.width || Math.round(rect.height) < target.height;

// The canvas draw of the crop at exactly the target size, with integer source bounds inside the photo
export const toSourceRect = (rect: Rect, source: Size): Rect => {
  const x = clamp(Math.round(rect.x), 0, source.width - 1);
  const y = clamp(Math.round(rect.y), 0, source.height - 1);
  return {
    x,
    y,
    width: clamp(Math.round(rect.width), 1, source.width - x),
    height: clamp(Math.round(rect.height), 1, source.height - y),
  };
};
