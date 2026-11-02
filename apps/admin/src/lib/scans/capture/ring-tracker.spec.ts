import { describe, expect, it } from 'vitest';
import { readingAt, RING_PITCH_DEGREES } from './capture.test-helper';
import {
  checkOrientationTimeout,
  computeRingCoverage,
  createRingTracker,
  detectRingFromPitch,
  forcePhotoCountMode,
  getLevel,
  getMissingSectors,
  getSectorCount,
  getSectorIndex,
  getShortestDelta,
  isPoseTilted,
  updateOrientation,
  type RingTrackerState,
  type SectorPhoto,
} from './ring-tracker';

const LOW_PITCH = RING_PITCH_DEGREES.low;

// Feeds readings one second apart (a slow, human walk) and returns the final tracker
const walk = (headings: readonly number[], pitch: number = LOW_PITCH, startState = createRingTracker(0)): RingTrackerState =>
  headings.reduce((state, heading, step) => updateOrientation(state, readingAt(heading, pitch, (step + 1) * 1000)), startState);

const sectorPhotos = (ring: SectorPhoto['ring'], sectors: readonly number[]): SectorPhoto[] =>
  sectors.map((sector) => ({ ring, sector, headingDegrees: sector * 15 }));

describe('getShortestDelta', () => {
  it.each([
    [350, 10, 20],
    [10, 350, -20],
    [0, 180, 180],
    [0, 190, -170],
    [720, 30, 30],
  ])('from %s° to %s° is %s°', (from, to, expected) => {
    expect(getShortestDelta(from, to)).toBe(expected);
  });
});

describe('updateOrientation: the unwrapped walk', () => {
  it('starts in waiting mode and switches to sectors on the first usable reading', () => {
    const state = updateOrientation(createRingTracker(0), readingAt(90, LOW_PITCH, 10));

    expect(state.mode).toBe('sectors');
    expect(state.unwrappedHeadingDegrees).toBe(0);
  });

  it('crosses north clockwise without jumping back 340°', () => {
    const state = walk([340, 350, 0, 10]);

    expect(state.unwrappedHeadingDegrees).toBeCloseTo(30);
  });

  it('crosses north counter-clockwise into negative degrees', () => {
    const state = walk([10, 0, 350, 340]);

    expect(state.unwrappedHeadingDegrees).toBeCloseTo(-30);
  });

  it('keeps counting past a full turn', () => {
    const headings = Array.from({ length: 38 }, (_, step) => (step * 10) % 360);

    expect(walk(headings).unwrappedHeadingDegrees).toBeCloseTo(370);
  });

  it('starts at the heading itself when the reading is north-referenced', () => {
    const state = updateOrientation(createRingTracker(0), { ...readingAt(0, LOW_PITCH, 10), compassHeading: 120 });

    expect(state.unwrappedHeadingDegrees).toBe(120);
  });

  it('holds the heading while the camera looks almost straight down (above 80°)', () => {
    const steep = walk([100], 79);
    const held = updateOrientation(steep, readingAt(120, 84, 2000));

    expect(held.pose?.headingDegrees).toBeCloseTo(100);
    expect(held.unwrappedHeadingDegrees).toBeCloseTo(0);
  });

  it('follows the heading again just below 80°', () => {
    const state = walk([100, 110], 79);

    expect(state.unwrappedHeadingDegrees).toBeCloseTo(10);
  });
});

describe('ring by tilt', () => {
  it.each([
    [0, 'low'],
    [42.4, 'low'],
    [42.5, 'top'],
    [90, 'top'],
  ] as const)('pitch %s° is the %s ring', (pitch, ring) => {
    expect(detectRingFromPitch(pitch)).toBe(ring);
  });

  it('reports the level relative to the ring target, clamped to ±1', () => {
    expect(getLevel(15, 'low')).toBe(0);
    expect(getLevel(27.5, 'low')).toBeCloseTo(0.5);
    expect(getLevel(2.5, 'low')).toBeCloseTo(-0.5);
    expect(getLevel(90, 'low')).toBe(1);
    expect(getLevel(0, 'top')).toBe(-1);
  });

  it('flags a rolled screen and a height that belongs to another ring', () => {
    expect(isPoseTilted({ headingDegrees: 0, pitchDownDegrees: 15, rollDegrees: 0 }, 'low')).toBe(false);
    expect(isPoseTilted({ headingDegrees: 0, pitchDownDegrees: 15, rollDegrees: 16 }, 'low')).toBe(true);
    expect(isPoseTilted({ headingDegrees: 0, pitchDownDegrees: 15, rollDegrees: -16 }, 'low')).toBe(true);
    expect(isPoseTilted({ headingDegrees: 0, pitchDownDegrees: 50, rollDegrees: 0 }, 'low')).toBe(true);
    expect(isPoseTilted({ headingDegrees: 0, pitchDownDegrees: 50, rollDegrees: 0 }, 'top')).toBe(false);
  });

  it('reads the pitch of a real reading', () => {
    const state = walk([0], RING_PITCH_DEGREES.top);

    expect(state.pose?.pitchDownDegrees).toBeCloseTo(70);
    expect(detectRingFromPitch(state.pose?.pitchDownDegrees ?? 0)).toBe('top');
  });
});

describe('sectors', () => {
  it('uses 15° sectors on the low ring (24) and 20° on the top ring (18)', () => {
    expect(getSectorCount('low')).toBe(24);
    expect(getSectorCount('top')).toBe(18);
  });

  it.each([
    [0, 0],
    [14.9, 0],
    [15, 1],
    [359, 23],
    [360, 0],
    [-15, 23],
    [-1, 23],
    [-360, 0],
  ])('heading %s° falls in low sector %s', (heading, sector) => {
    expect(getSectorIndex('low', heading)).toBe(sector);
  });
});

describe('computeRingCoverage', () => {
  it('measures the low ring as filled sectors out of 24', () => {
    const coverage = computeRingCoverage('low', sectorPhotos('low', [0, 1, 2, 3, 4, 5]), 'sectors');

    expect(coverage.progress).toBe(0.25);
    expect(coverage.isComplete).toBe(false);
    expect(getMissingSectors(coverage)).toHaveLength(18);
  });

  it('counts a sector once however many photos it holds', () => {
    const coverage = computeRingCoverage('low', sectorPhotos('low', [3, 3, 3]), 'sectors');

    expect(coverage.photoCount).toBe(3);
    expect(coverage.progress).toBeCloseTo(1 / 24);
  });

  it('completes the low ring when all 24 sectors hold a photo', () => {
    const allSectors = Array.from({ length: 24 }, (_, sector) => sector);

    expect(computeRingCoverage('low', sectorPhotos('low', allSectors), 'sectors').isComplete).toBe(true);
  });

  it('ignores photos of other rings, including the retired middle one', () => {
    expect(computeRingCoverage('top', sectorPhotos('low', [0, 1, 2]), 'sectors').photoCount).toBe(0);
    expect(computeRingCoverage('low', sectorPhotos('mid', [0, 1, 2]), 'sectors').photoCount).toBe(0);
  });

  it('judges the top ring by 16 photos spread over at least 270°', () => {
    const photosAt = (headings: readonly number[]): SectorPhoto[] =>
      headings.map((headingDegrees) => ({ ring: 'top', sector: 0, headingDegrees }));
    const sixteenOver300 = photosAt(Array.from({ length: 16 }, (_, step) => step * 20));
    const sixteenOver150 = photosAt(Array.from({ length: 16 }, (_, step) => step * 10));
    const eightOver300 = photosAt(Array.from({ length: 8 }, (_, step) => step * 40));

    expect(computeRingCoverage('top', sixteenOver300, 'sectors').isComplete).toBe(true);
    expect(computeRingCoverage('top', sixteenOver150, 'sectors').progress).toBeCloseTo(150 / 270);
    expect(computeRingCoverage('top', eightOver300, 'sectors').progress).toBeCloseTo(0.5);
  });

  it('counts photos against the ring target in photo-count mode', () => {
    const photos: SectorPhoto[] = Array.from({ length: 12 }, () => ({ ring: 'low', sector: null, headingDegrees: null }));

    expect(computeRingCoverage('low', photos, 'photo_count').progress).toBe(0.5);
    expect(computeRingCoverage('top', photos.map((photo) => ({ ...photo, ring: 'top' })), 'photo_count').progress).toBe(0.75);
  });
});

describe('fallback to photo-count mode', () => {
  it('falls back when no reading arrives within 1.5 s', () => {
    const tracker = createRingTracker(1000);

    expect(checkOrientationTimeout(tracker, 2499).mode).toBe('waiting');
    expect(checkOrientationTimeout(tracker, 2500)).toMatchObject({ mode: 'photo_count', fallbackReason: 'no_events' });
  });

  it('treats readings without alpha or beta as no reading at all', () => {
    const empty = { alpha: null, beta: null, gamma: null, timestampMs: 500 };
    const noAlpha = { ...readingAt(0, LOW_PITCH, 600), alpha: null };
    const state = updateOrientation(updateOrientation(createRingTracker(0), empty), noAlpha);

    expect(state.mode).toBe('waiting');
    expect(checkOrientationTimeout(state, 1500).fallbackReason).toBe('no_events');
  });

  it('does not time out once readings arrive', () => {
    const state = walk([0]);

    expect(checkOrientationTimeout(state, 60_000).mode).toBe('sectors');
  });

  it('tolerates one jump over 25° and keeps it out of the walk', () => {
    const state = walk([0, 10, 60, 70]);

    expect(state.mode).toBe('sectors');
    expect(state.jitterStrikesAtMs).toHaveLength(1);
    // 0 → 10 counts, 10 → 60 is a jump (re-baseline only), 60 → 70 counts
    expect(state.unwrappedHeadingDegrees).toBeCloseTo(20);
  });

  it('falls back after 3 jumps within 2 s', () => {
    const jumpy = [0, 60, 120, 180].reduce(
      (state, heading, step) => updateOrientation(state, readingAt(heading, LOW_PITCH, 100 + step * 400)),
      createRingTracker(0),
    );

    expect(jumpy).toMatchObject({ mode: 'photo_count', fallbackReason: 'jitter' });
  });

  it('forgives jumps spread over more than 2 s', () => {
    const slowJumps = [0, 60, 120, 180].reduce(
      (state, heading, step) => updateOrientation(state, readingAt(heading, LOW_PITCH, 100 + step * 1500)),
      createRingTracker(0),
    );

    expect(slowJumps.mode).toBe('sectors');
  });

  it('stays in photo-count mode for the rest of the session', () => {
    const fallen = forcePhotoCountMode(createRingTracker(0), 'sensor_denied');
    const later = updateOrientation(fallen, readingAt(0, LOW_PITCH, 100));

    expect(later).toBe(fallen);
    expect(forcePhotoCountMode(fallen, 'jitter').fallbackReason).toBe('sensor_denied');
  });
});
