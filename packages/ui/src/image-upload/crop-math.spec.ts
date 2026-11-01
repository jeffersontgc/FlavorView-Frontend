import { describe, expect, it } from 'vitest';
import {
  clampCropState,
  createCenteredCrop,
  getCropRect,
  getFullCropSize,
  getImageTransform,
  isLowResolutionCrop,
  MAX_ZOOM,
  panCrop,
  toSourceRect,
  zoomCrop,
} from './crop-math';

const DISH = 4 / 3;
const COVER = 16 / 9;
const LANDSCAPE = { width: 4000, height: 3000 };
const PORTRAIT = { width: 3000, height: 4000 };

describe('getFullCropSize', () => {
  it('is the largest rectangle of the target shape inside the photo', () => {
    expect(getFullCropSize(LANDSCAPE, DISH)).toEqual({ width: 4000, height: 3000 });
    expect(getFullCropSize(LANDSCAPE, COVER)).toEqual({ width: 4000, height: 2250 });
    expect(getFullCropSize(PORTRAIT, 1)).toEqual({ width: 3000, height: 3000 });
  });
});

describe('createCenteredCrop / getCropRect', () => {
  it('starts centered at zoom 1', () => {
    const state = createCenteredCrop(PORTRAIT, DISH);
    expect(getCropRect(PORTRAIT, DISH, state)).toEqual({ x: 0, y: 875, width: 3000, height: 2250 });
  });

  it('keeps the crop inside the photo when the center goes past an edge', () => {
    const rect = getCropRect(LANDSCAPE, 1, { centerX: 99_999, centerY: -50, zoom: 2 });
    expect(rect).toEqual({ x: 2500, y: 0, width: 1500, height: 1500 });
  });

  it('clamps the zoom between 1 and the maximum', () => {
    expect(clampCropState(LANDSCAPE, DISH, { centerX: 0, centerY: 0, zoom: 99 }).zoom).toBe(MAX_ZOOM);
    expect(clampCropState(LANDSCAPE, DISH, { centerX: 0, centerY: 0, zoom: 0.1 }).zoom).toBe(1);
    expect(clampCropState(LANDSCAPE, DISH, { centerX: 0, centerY: 0, zoom: Number.NaN }).zoom).toBe(1);
  });
});

describe('panCrop', () => {
  it('moves the crop against the drag, in photo pixels', () => {
    const zoomed = zoomCrop(LANDSCAPE, DISH, createCenteredCrop(LANDSCAPE, DISH), 2);
    // Frame 400 px wide showing 2000 photo px: 1 screen px = 5 photo px; dragging right shows more of the left
    const moved = panCrop(LANDSCAPE, DISH, zoomed, { x: 100, y: 0 }, 400);
    expect(getCropRect(LANDSCAPE, DISH, moved).x).toBe(1000 - 500);
  });

  it('stops at the edge', () => {
    const zoomed = zoomCrop(LANDSCAPE, DISH, createCenteredCrop(LANDSCAPE, DISH), 2);
    const moved = panCrop(LANDSCAPE, DISH, zoomed, { x: 10_000, y: 10_000 }, 400);
    expect(getCropRect(LANDSCAPE, DISH, moved)).toMatchObject({ x: 0, y: 0 });
  });
});

describe('zoomCrop', () => {
  it('zooms on the center by default', () => {
    const rect = getCropRect(LANDSCAPE, DISH, zoomCrop(LANDSCAPE, DISH, createCenteredCrop(LANDSCAPE, DISH), 2));
    expect(rect).toEqual({ x: 1000, y: 750, width: 2000, height: 1500 });
  });

  it('keeps the photo point under the focus in place', () => {
    const start = createCenteredCrop(LANDSCAPE, DISH);
    const rect = getCropRect(LANDSCAPE, DISH, zoomCrop(LANDSCAPE, DISH, start, 2, { x: 0, y: 0 }));
    expect(rect).toEqual({ x: 0, y: 0, width: 2000, height: 1500 });
  });
});

describe('getImageTransform', () => {
  it('scales the photo to the frame and shifts it to the crop', () => {
    expect(getImageTransform({ x: 1000, y: 750, width: 2000, height: 1500 }, 400)).toEqual({ scale: 0.2, translateX: -200, translateY: -150 });
  });
});

describe('isLowResolutionCrop', () => {
  it('flags a crop with fewer photo pixels than the stored size', () => {
    expect(isLowResolutionCrop({ x: 0, y: 0, width: 1200, height: 900 }, { width: 1600, height: 1200 })).toBe(true);
    expect(isLowResolutionCrop({ x: 0, y: 0, width: 1599.6, height: 1199.7 }, { width: 1600, height: 1200 })).toBe(false);
  });

  it('turns on when zooming a big photo too far', () => {
    const rect = getCropRect(LANDSCAPE, DISH, zoomCrop(LANDSCAPE, DISH, createCenteredCrop(LANDSCAPE, DISH), 3));
    expect(isLowResolutionCrop(rect, { width: 1600, height: 1200 })).toBe(true);
  });
});

describe('toSourceRect', () => {
  it('rounds to whole pixels inside the photo', () => {
    expect(toSourceRect({ x: 10.4, y: -0.2, width: 999.6, height: 3000.4 }, LANDSCAPE)).toEqual({ x: 10, y: 0, width: 1000, height: 3000 });
  });
});
