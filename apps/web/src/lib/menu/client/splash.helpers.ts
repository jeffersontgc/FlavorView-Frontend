import { SPLASH_FADE_DURATION_MS, SPLASH_MAX_DURATION_MS, SPLASH_MIN_DURATION_MS } from '../constants';

// Timing rule of the splash, free of the DOM so it can be tested with fake timers. Times are navigation times
// (performance.now()): the 600 ms minimum counts from the splash's first paint, the 2.5 s cap from the navigation.

export const waitFor = (durationMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, durationMs));
  });

// Waits from now: at least 600 ms after the first paint, and the fade (250 ms) starts by 2.25 s so the splash is gone
// at 2.5 s. splash-paint.js skips a splash painted too late for both, so the minimum never pushes past the cap
export const getSplashWaits = (paintedAtMs: number, nowMs: number): { minimumMs: number; deadlineMs: number } => ({
  minimumMs: Math.max(0, paintedAtMs + SPLASH_MIN_DURATION_MS - nowMs),
  deadlineMs: Math.max(0, SPLASH_MAX_DURATION_MS - SPLASH_FADE_DURATION_MS - nowMs),
});

// Resolves when the splash should start leaving: images settled and the minimum reached, or the deadline, whichever
// comes first
export const waitForSplashExit = (imagesSettled: Promise<unknown>, paintedAtMs: number, nowMs: number): Promise<void> => {
  const { minimumMs, deadlineMs } = getSplashWaits(paintedAtMs, nowMs);
  const ready = Promise.all([imagesSettled, waitFor(minimumMs)]).then(() => undefined);
  return Promise.race([ready, waitFor(deadlineMs)]);
};
