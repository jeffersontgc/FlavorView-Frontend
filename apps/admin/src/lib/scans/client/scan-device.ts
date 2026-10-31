// What this device can do for a scan. Browser only

const COARSE_POINTER_QUERY = '(pointer: coarse)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const LANDSCAPE_QUERY = '(orientation: landscape)';
const IOS_DEVICE_PATTERN = /iPad|iPhone|iPod/;
const MAC_USER_AGENT = 'Macintosh';
// iPadOS reports a Mac user agent; only the touch points give it away
const MIN_TOUCH_POINTS_OF_IPAD = 2;

// The scan is phone-only (spec §2): a touch screen and a camera API. Anything else gets screen D (the QR)
export const isCaptureCapable = (): boolean =>
  window.matchMedia(COARSE_POINTER_QUERY).matches && typeof navigator.mediaDevices?.getUserMedia === 'function';

export const isIosDevice = (): boolean =>
  IOS_DEVICE_PATTERN.test(navigator.userAgent) ||
  (navigator.userAgent.includes(MAC_USER_AGENT) && navigator.maxTouchPoints >= MIN_TOUCH_POINTS_OF_IPAD);

export const prefersReducedMotion = (): boolean => window.matchMedia(REDUCED_MOTION_QUERY).matches;

export const watchLandscape = (onChange: (isLandscape: boolean) => void): (() => void) => {
  const query = window.matchMedia(LANDSCAPE_QUERY);
  const handleChange = (event: MediaQueryListEvent) => onChange(event.matches);
  query.addEventListener('change', handleChange);
  return () => query.removeEventListener('change', handleChange);
};

export const isLandscape = (): boolean => window.matchMedia(LANDSCAPE_QUERY).matches;
