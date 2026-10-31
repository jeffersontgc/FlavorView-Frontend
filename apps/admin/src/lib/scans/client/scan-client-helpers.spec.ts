import { describe, expect, it } from 'vitest';
import { RETICLE_ELLIPSE } from '../capture/quality-check';
import type { StoredPhoto } from '../capture/capture-store';
import { createHeldBackStore } from './held-back-store';
import { getPhotoSize, PHOTO_MAX_LONG_SIDE_PX } from './photo-capture';
import { computeReticleBox, RETICLE_MAX_VIEWPORT_FRACTION, RETICLE_MAX_WIDTH_PX } from './reticle-layout';
import { parsePlateDiameter, sampleEvenly } from './review-screen';

const SCAN_UUID = 's';
const PORTRAIT_STREAM = { width: 1440, height: 1920 };
const RETICLE_RATIO = RETICLE_ELLIPSE.radiusY / RETICLE_ELLIPSE.radiusX;

const pendingPhoto = (index: number): StoredPhoto => ({
  scanUuid: SCAN_UUID,
  index,
  ring: 'low',
  sector: index,
  headingDegrees: 0,
  blob: new Blob([]),
  uploaded: false,
  createdAt: index,
});

describe('computeReticleBox', () => {
  it.each([360, 390, 430])('never draws the reticle wider than 78%% of a %spx wide phone screen', (screenWidth) => {
    const box = computeReticleBox(PORTRAIT_STREAM, { width: screenWidth, height: screenWidth * 2.16 });

    expect(box?.width).toBeLessThanOrEqual(screenWidth * RETICLE_MAX_VIEWPORT_FRACTION);
    expect(box?.width).toBeLessThanOrEqual(RETICLE_MAX_WIDTH_PX);
    expect((box?.height ?? 0) / (box?.width ?? 1)).toBeCloseTo(RETICLE_RATIO);
    expect(box?.centerX).toBeCloseTo(screenWidth / 2);
  });

  it('centers the reticle where the quality check looks, under object-fit cover', () => {
    // A 4:3 landscape stream on a portrait screen is scaled to the height and cropped at the sides
    const box = computeReticleBox({ width: 1920, height: 1440 }, { width: 390, height: 844 });
    const scale = 844 / 1440;

    expect(box?.centerY).toBeCloseTo(RETICLE_ELLIPSE.centerY * 1440 * scale);
    expect(box?.centerX).toBeCloseTo(195);
  });

  it('caps the reticle at 340 px on a large screen', () => {
    expect(computeReticleBox(PORTRAIT_STREAM, { width: 1024, height: 1366 })?.width).toBe(RETICLE_MAX_WIDTH_PX);
  });

  it('has no box until the video and the screen have a size', () => {
    expect(computeReticleBox({ width: 0, height: 0 }, { width: 390, height: 844 })).toBeNull();
    expect(computeReticleBox(PORTRAIT_STREAM, { width: 0, height: 844 })).toBeNull();
  });
});

describe('parsePlateDiameter', () => {
  it.each([
    ['27', 27],
    [' 27.5 ', 27.5],
    ['27,5', 27.5],
    ['10', 10],
    ['60', 60],
  ])('reads "%s" as %s cm', (typed, diameter) => {
    expect(parsePlateDiameter(typed)).toBe(diameter);
  });

  it.each(['', '9.9', '60.1', 'abc', '27cm', 'NaN', 'Infinity'])('refuses "%s"', (typed) => {
    expect(parsePlateDiameter(typed)).toBeNull();
  });
});

describe('sampleEvenly', () => {
  it('keeps every item when there are few', () => {
    expect(sampleEvenly([1, 2, 3], 18)).toEqual([1, 2, 3]);
  });

  it('picks evenly spread items, starting with the first', () => {
    const photos = Array.from({ length: 64 }, (_, index) => index);
    const sample = sampleEvenly(photos, 18);

    expect(sample).toHaveLength(18);
    expect(sample[0]).toBe(0);
    expect(new Set(sample).size).toBe(18);
    expect(sample.at(-1)).toBeGreaterThan(56);
  });
});

describe('getPhotoSize', () => {
  it('limits the long side to 2048 px, keeping the ratio', () => {
    expect(getPhotoSize(3024, 4032)).toEqual({ width: 1536, height: PHOTO_MAX_LONG_SIDE_PX });
    expect(getPhotoSize(4032, 3024)).toEqual({ width: PHOTO_MAX_LONG_SIDE_PX, height: 1536 });
  });

  it('never upscales a smaller stream', () => {
    expect(getPhotoSize(1440, 1920)).toEqual({ width: 1440, height: 1920 });
  });
});

describe('createHeldBackStore', () => {
  const baseStore = {
    listPhotos: async () => [pendingPhoto(0), pendingPhoto(1), pendingPhoto(2)],
    listPending: async () => [pendingPhoto(0), pendingPhoto(1), pendingPhoto(2)],
    markUploaded: async () => undefined,
  };

  it('holds back the newest photo while capturing, so undo never races an upload', async () => {
    const store = createHeldBackStore(baseStore, () => 2);

    expect((await store.listPending(SCAN_UUID)).map(({ index }) => index)).toEqual([0, 1]);
    expect(await store.listPhotos(SCAN_UUID)).toHaveLength(3);
  });

  it('holds nothing back outside capture', async () => {
    const store = createHeldBackStore(baseStore, () => null);

    expect(await store.listPending(SCAN_UUID)).toHaveLength(3);
  });
});
