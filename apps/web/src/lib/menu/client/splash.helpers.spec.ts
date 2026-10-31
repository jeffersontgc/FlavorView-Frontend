import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSplashWaits, waitForSplashExit } from './splash.helpers';

// Navigation time at which the splash starts leaving, for a splash first painted at `paintedAtMs` and a script
// running at `nowMs`
const measureExit = async (imagesSettled: Promise<unknown>, paintedAtMs: number, nowMs: number): Promise<number> => {
  let exitedAt = -1;
  const startedAt = Date.now();
  void waitForSplashExit(imagesSettled, paintedAtMs, nowMs).then(() => {
    exitedAt = Date.now() - startedAt + nowMs;
  });
  await vi.runAllTimersAsync();
  return exitedAt;
};

const settleAfter = (delayMs: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, delayMs));
const neverSettles = (): Promise<void> => new Promise(() => undefined);

describe('splash timing rule', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays 600 ms after its first paint even when the images are already there', async () => {
    expect(await measureExit(Promise.resolve(), 0, 0)).toBe(600);
    expect(await measureExit(Promise.resolve(), 300, 100)).toBe(900);
  });

  it('counts the minimum from the first paint, not from the navigation', async () => {
    // Painted late (slow CSS) after the script already ran, or the script runs well after the paint
    expect(await measureExit(Promise.resolve(), 1300, 1300)).toBe(1900);
    expect(await measureExit(Promise.resolve(), 1000, 1400)).toBe(1600);
  });

  it('leaves as soon as the images settle after the minimum', async () => {
    expect(await measureExit(settleAfter(1200), 0, 0)).toBe(1200);
  });

  it('starts the fade by 2.25 s from the navigation so it is gone at 2.5 s when the images never settle', async () => {
    expect(await measureExit(neverSettles(), 0, 0)).toBe(2250);
    expect(await measureExit(neverSettles(), 1000, 1000)).toBe(2250);
  });

  it('the cap wins over a minimum that would run past it', async () => {
    expect(await measureExit(Promise.resolve(), 2000, 2000)).toBe(2250);
  });

  it('leaves right away when the script runs after the cap', async () => {
    expect(await measureExit(neverSettles(), 0, 3000)).toBe(3000);
  });

  it('never waits a negative time', () => {
    expect(getSplashWaits(0, 5000)).toEqual({ minimumMs: 0, deadlineMs: 0 });
    expect(getSplashWaits(1000, 1100)).toEqual({ minimumMs: 500, deadlineMs: 1150 });
  });
});
