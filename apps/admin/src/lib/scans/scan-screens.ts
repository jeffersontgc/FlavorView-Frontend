import type { IconName } from '@flavorview/ui/icon-registry';
import { SCAN_RINGS, type ScanRing } from './capture/capture-constants';

// Static pieces of the scan screens that are not copy (copy lives in capture/scan-copy.ts)

// One icon per "Prepara la escena" tip, in the order of SCAN_COPY.prepare.tips
export const PREPARE_TIP_ICONS: readonly IconName[] = ['sun', 'move-3d', 'square', 'sparkles', 'hand'];

// The tips take two screens ("1 de 2", "2 de 2")
export const PREPARE_STEPS: readonly number[] = [1, 2];

// Ids the browser script looks up
export const SCAN_DOM_IDS = {
  exitDialog: 'scan-exit-dialog',
  helpDialog: 'scan-help-dialog',
  replaceDialog: 'scan-replace-dialog',
  diameterInput: 'scan-plate-diameter',
  desktopQr: 'scan-desktop-qr',
} as const;

// Ring dial geometry (mockup: r = 46 on a 120 viewBox, 9px stroke)
export const DIAL_RADIUS = 46;
export const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

export const RING_ORDER: readonly ScanRing[] = SCAN_RINGS;
