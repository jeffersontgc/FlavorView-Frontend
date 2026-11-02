import { getCurrentSector } from './capture-selectors';
import type { CaptureSession } from './capture-session-types';
import type { PlateEllipse } from './plate-ellipse';

// What the ?debug=1 overlay prints about the live capture, as label/value rows. Developer-only text, so it
// is not translated. Pure

export type DiagnosticLine = { label: string; value: string };

const NO_VALUE = '–';
const METRIC_DECIMALS = 2;
const ANGLE_DECIMALS = 0;

const formatNumber = (value: number, decimals: number = METRIC_DECIMALS): string => value.toFixed(decimals);

const formatOptional = (value: number | null | undefined, decimals?: number): string =>
  value === null || value === undefined ? NO_VALUE : formatNumber(value, decimals);

const formatPlate = (plate: PlateEllipse | null): string =>
  plate
    ? `c=(${formatNumber(plate.centerX)}, ${formatNumber(plate.centerY)}) r=(${formatNumber(plate.radiusX)}, ${formatNumber(plate.radiusY)}) conf=${formatNumber(plate.confidence)}`
    : NO_VALUE;

const getMsSince = (fromMs: number | null, nowMs: number): string => (fromMs === null ? NO_VALUE : `${Math.max(0, nowMs - fromMs)} ms`);

const getPoseLines = (session: CaptureSession): DiagnosticLine[] => {
  const { tracker } = session;
  return [
    { label: 'mode', value: tracker.fallbackReason ? `${tracker.mode} (${tracker.fallbackReason})` : tracker.mode },
    { label: 'ring / sector', value: `${session.ring} / ${getCurrentSector(session) ?? NO_VALUE}` },
    { label: 'heading', value: `${formatOptional(tracker.pose?.headingDegrees, ANGLE_DECIMALS)}° (walked ${formatNumber(tracker.unwrappedHeadingDegrees, ANGLE_DECIMALS)}°)` },
    { label: 'pitch / roll', value: `${formatOptional(tracker.pose?.pitchDownDegrees, ANGLE_DECIMALS)}° / ${formatOptional(tracker.pose?.rollDegrees, ANGLE_DECIMALS)}°` },
    { label: 'deg/s', value: formatNumber(tracker.degreesPerSecond, 1) },
  ];
};

const getFrameLines = (session: CaptureSession): DiagnosticLine[] => {
  const metrics = session.lastFrame?.metrics;
  return [
    { label: 'hint', value: session.hint },
    { label: 'accepted', value: session.lastFrame ? String(session.lastFrame.isAccepted) : NO_VALUE },
    { label: 'sharpness', value: formatOptional(metrics?.sharpness, 1) },
    { label: 'brightness', value: formatOptional(metrics?.brightness, 1) },
    { label: 'edgeSpread', value: formatOptional(metrics?.edgeSpread) },
    { label: 'edgeDensity', value: formatOptional(metrics?.edgeDensity) },
    { label: 'centerOffset', value: formatOptional(metrics?.centerOffset) },
    { label: 'centerContrast', value: formatOptional(metrics?.centerContrast) },
    { label: 'plate (frame)', value: formatPlate(metrics?.plate ?? null) },
    { label: 'plate (shown)', value: session.plate ? `${formatPlate(session.plate)} ${session.plate.isConfident ? 'ON' : 'off'}` : NO_VALUE },
  ];
};

export const buildDiagnosticLines = (session: CaptureSession, nowMs: number): DiagnosticLine[] => [
  ...getFrameLines(session),
  ...getPoseLines(session),
  { label: 'shots', value: String(session.photos.length) },
  { label: 'since last shot', value: getMsSince(session.lastShotAtMs, nowMs) },
];
