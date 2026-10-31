import { describe, expect, it } from 'vitest';
import { SPLASH_LATEST_PAINT_MS, SPLASH_PAINT_MARK, SPLASH_SCREEN_SELECTOR } from '../constants';
import { createFakeFrameClock, createFakeRoot, runGateScript } from './gate-script.test-utils';
import splashPaintSource from './splash-paint.js?raw';

const DATASET = {
  latestPaintMs: String(SPLASH_LATEST_PAINT_MS),
  paintMark: SPLASH_PAINT_MARK,
  splashSelector: SPLASH_SCREEN_SELECTOR,
};

// The page as the frames see it: whether the splash element was parsed yet
const createPage = (isSplashParsed: boolean) => {
  const page = { isSplashParsed };
  const querySelector = (selector: string): unknown => (selector === SPLASH_SCREEN_SELECTOR && page.isSplashParsed ? {} : null);
  return { page, querySelector };
};

describe('splash first-paint mark (inline head script)', () => {
  it('marks the first frame that paints the splash', () => {
    const root = createFakeRoot({ 'data-splash': 'on' });
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock, querySelector: createPage(true).querySelector });
    expect(frameClock.marks).toEqual([]);

    frameClock.runFrame(1300);
    expect(frameClock.marks).toEqual([SPLASH_PAINT_MARK]);
    expect(root.getAttribute('data-splash')).toBe('on');
  });

  it('waits for a frame that has the splash in the page', () => {
    const root = createFakeRoot({ 'data-splash': 'on' });
    const frameClock = createFakeFrameClock();
    const { page, querySelector } = createPage(false);
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock, querySelector });

    frameClock.runFrame(200);
    expect(frameClock.marks).toEqual([]);
    page.isSplashParsed = true;
    frameClock.runFrame(216);
    expect(frameClock.marks).toEqual([SPLASH_PAINT_MARK]);
  });

  it('skips the splash, before it is painted, when its first frame is too late for the full minimum', () => {
    const root = createFakeRoot({ 'data-splash': 'on' });
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock, querySelector: createPage(true).querySelector });

    frameClock.runFrame(SPLASH_LATEST_PAINT_MS + 1);
    expect(root.getAttribute('data-splash')).toBeNull();
    expect(frameClock.marks).toEqual([]);
  });

  it('does nothing when the splash is off (later loads, deep links, no storage)', () => {
    const root = createFakeRoot();
    const frameClock = createFakeFrameClock();
    runGateScript(splashPaintSource, { dataset: DATASET, root, frameClock, querySelector: createPage(true).querySelector });
    frameClock.runFrame(100);
    expect(frameClock.marks).toEqual([]);
  });
});
