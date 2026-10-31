import type { Page } from '@playwright/test';

// Walks the phone around the plate by dispatching `deviceorientation` events, as a person would: small alpha
// steps at a steady speed, the tilt (beta) of the ring being shot, the phone held level (gamma 0)

export type RingName = 'low' | 'mid' | 'top';

// Tilt that puts the camera at each ring's height (camera pitch ≈ 90° − beta: 15°, 40°, 70° below the horizon)
export const RING_BETA: Record<RingName, number> = { low: 75, mid: 50, top: 20 };
export const RING_ORDER: readonly RingName[] = ['low', 'mid', 'top'];

// ~20°/s: under the capture's 30°/s "Más despacio" limit, the pace of someone walking around a table
const DEFAULT_STEP_DEGREES = 1;
const DEFAULT_STEP_MS = 50;

export type SweepOptions = {
  beta: number;
  // How far to walk at most
  degrees: number;
  startAlpha?: number;
  stepDegrees?: number;
  stepMs?: number;
  // Stop as soon as this ring is complete (its tab is marked done, or the dial moved on)
  untilRingDone?: RingName;
};

export type SweepResult = { walkedDegrees: number; endAlpha: number };

export const sweepOrientation = (page: Page, options: SweepOptions): Promise<SweepResult> =>
  page.evaluate(
    ({ beta, degrees, startAlpha, stepDegrees, stepMs, untilRingDone }) =>
      new Promise<SweepResult>((resolve) => {
        let walked = 0;
        const isRingDone = (): boolean => {
          if (!untilRingDone) return false;
          const tab = document.querySelector(`[data-camera-ring="${untilRingDone}"]`);
          const finish = document.querySelector('[data-camera-finish]');
          return Boolean(
            tab && (tab.hasAttribute('data-done') || tab.getAttribute('aria-pressed') !== 'true' || finish?.hasAttribute('data-ready')),
          );
        };
        const timer = window.setInterval(() => {
          // Walking clockwise around the plate turns the compass the other way
          const alpha = (((startAlpha - walked) % 360) + 360) % 360;
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta, gamma: 0, absolute: false }));
          walked += stepDegrees;
          if (walked > degrees || isRingDone()) {
            window.clearInterval(timer);
            resolve({ walkedDegrees: walked, endAlpha: (((startAlpha - walked) % 360) + 360) % 360 });
          }
        }, stepMs);
      }),
    {
      beta: options.beta,
      degrees: options.degrees,
      startAlpha: options.startAlpha ?? 0,
      stepDegrees: options.stepDegrees ?? DEFAULT_STEP_DEGREES,
      stepMs: options.stepMs ?? DEFAULT_STEP_MS,
      untilRingDone: options.untilRingDone ?? null,
    },
  );

// One lap per ring, low → mid → top, each until the capture marks it complete (at most 1.4 laps)
const MAX_LAP_DEGREES = 500;

export const sweepAllRings = async (page: Page, rings: readonly RingName[] = RING_ORDER, startAlpha = 0): Promise<number> => {
  let alpha = startAlpha;
  for (const ring of rings) {
    const result = await sweepOrientation(page, { beta: RING_BETA[ring], degrees: MAX_LAP_DEGREES, startAlpha: alpha, untilRingDone: ring });
    alpha = result.endAlpha;
  }
  return alpha;
};
