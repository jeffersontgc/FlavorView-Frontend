import { describe, expect, it } from 'vitest';
import { getCoverPlacement, getGuideRect, mapGuideToVideo } from './camera-frame';

const PHONE = { width: 390, height: 844 };
const INSETS = { top: 76, right: 16, bottom: 148, left: 16 };
const DISH = 4 / 3;

describe('getGuideRect', () => {
  it('is as wide as the phone allows, 4:3, centered between the buttons', () => {
    const guide = getGuideRect(PHONE, DISH, INSETS);
    expect(guide.width).toBe(358);
    expect(guide.height).toBeCloseTo(268.5);
    expect(guide.x).toBe(16);
    expect(guide.y).toBeCloseTo(76 + (844 - 76 - 148 - 268.5) / 2);
  });

  it('is limited by the height on a landscape screen', () => {
    const guide = getGuideRect({ width: 1280, height: 720 }, DISH, INSETS);
    expect(guide.height).toBeCloseTo(720 - 76 - 148);
    expect(guide.width).toBeCloseTo(496 * DISH);
  });
});

describe('getCoverPlacement', () => {
  it('fills the viewport, cropping the video sides on a portrait phone', () => {
    const placement = getCoverPlacement(PHONE, { width: 1920, height: 1080 });
    expect(placement.scale).toBeCloseTo(844 / 1080);
    expect(placement.offsetY).toBeCloseTo(0);
    expect(placement.offsetX).toBeLessThan(0);
  });
});

describe('mapGuideToVideo', () => {
  it('maps the guide to the video pixels it covers, keeping 4:3', () => {
    const video = { width: 1440, height: 1920 };
    const area = mapGuideToVideo(getGuideRect(PHONE, DISH, INSETS), PHONE, video);
    expect(area.width / area.height).toBeCloseTo(DISH, 2);
    expect(area.x).toBeGreaterThanOrEqual(0);
    expect(area.x + area.width).toBeLessThanOrEqual(video.width);
    expect(area.y + area.height).toBeLessThanOrEqual(video.height);
  });

  it('is the whole video when the guide covers the viewport exactly', () => {
    const viewport = { width: 400, height: 300 };
    expect(mapGuideToVideo({ x: 0, y: 0, width: 400, height: 300 }, viewport, { width: 1600, height: 1200 })).toEqual({
      x: 0,
      y: 0,
      width: 1600,
      height: 1200,
    });
  });
});
