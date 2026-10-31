import { describe, expect, it } from 'vitest';
import { SPLASH_LATEST_PAINT_MS, SPLASH_PAINT_MARK } from '../constants';
import { createFakeFrameClock, createFakeRoot, runGateScript } from './gate-script.test-utils';
import splashPaintSource from './splash-paint.js?raw';

const DATASET = { latestPaintMs: String(SPLASH_LATEST_PAINT_MS), paintMark: SPLASH_PAINT_MARK };

describe('splash first-paint mark (inline script after the splash)', () => {
  it('marks the first frame of a splash that is on', () => {
    const root = createFakeRoot({ 'data-splash': 'on' });
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock });
    expect(frameClock.marks).toEqual([]);

    frameClock.runFrame(1300);
    expect(frameClock.marks).toEqual([SPLASH_PAINT_MARK]);
    expect(root.getAttribute('data-splash')).toBe('on');
  });

  it('skips the splash, before it is painted, when the first frame is too late for the full minimum', () => {
    const root = createFakeRoot({ 'data-splash': 'on' });
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock });

    frameClock.runFrame(SPLASH_LATEST_PAINT_MS + 1);
    expect(root.getAttribute('data-splash')).toBeNull();
    expect(frameClock.marks).toEqual([]);
  });

  it('does nothing when the splash is off (later loads, deep links, no storage)', () => {
    const root = createFakeRoot();
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock });
    frameClock.runFrame(100);
    expect(frameClock.marks).toEqual([]);
  });
});
