import type { PermissionResult } from '../capture/capture-session-types';
import type { OrientationReading } from '../capture/ring-tracker';

// Phone orientation for the ring tracker (spec §5). Browser only

type PermissionRequestable = { requestPermission?: () => Promise<PermissionState | 'granted' | 'denied'> };
type CompassOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };

const GRANTED = 'granted';
// Android Chrome: north-referenced, so sectors line up again after a reload or "Agregar más fotos"
const ABSOLUTE_EVENT = 'deviceorientationabsolute';
const RELATIVE_EVENT = 'deviceorientation';

// Must be called inside the tap: iOS 13+ only asks for a user gesture. Elsewhere there is nothing to ask;
// a phone without the sensor simply sends no events and the tracker falls back to counting photos
export const requestMotionPermission = (): Promise<PermissionResult> => {
  if (typeof DeviceOrientationEvent === 'undefined') return Promise.resolve('unavailable');
  const { requestPermission } = DeviceOrientationEvent as unknown as PermissionRequestable;
  if (typeof requestPermission !== 'function') return Promise.resolve('granted');
  return requestPermission.call(DeviceOrientationEvent).then(
    (state): PermissionResult => (state === GRANTED ? 'granted' : 'denied'),
    (): PermissionResult => 'denied',
  );
};

const toReading = (event: DeviceOrientationEvent, isAbsolute: boolean): OrientationReading => ({
  alpha: event.alpha,
  beta: event.beta,
  gamma: event.gamma,
  compassHeading: (event as CompassOrientationEvent).webkitCompassHeading ?? null,
  isAbsolute,
  timestampMs: Date.now(),
});

// Listens to both events: once the absolute one delivers real readings, the relative one is ignored
export const listenToOrientation = (onReading: (reading: OrientationReading) => void): (() => void) => {
  let hasAbsoluteReadings = false;
  const handleAbsolute = (event: Event) => {
    if (!(event instanceof DeviceOrientationEvent) || event.alpha === null) return;
    hasAbsoluteReadings = true;
    onReading(toReading(event, true));
  };
  const handleRelative = (event: Event) => {
    if (!(event instanceof DeviceOrientationEvent) || hasAbsoluteReadings) return;
    onReading(toReading(event, event.absolute));
  };
  window.addEventListener(ABSOLUTE_EVENT, handleAbsolute);
  window.addEventListener(RELATIVE_EVENT, handleRelative);
  return () => {
    window.removeEventListener(ABSOLUTE_EVENT, handleAbsolute);
    window.removeEventListener(RELATIVE_EVENT, handleRelative);
  };
};
