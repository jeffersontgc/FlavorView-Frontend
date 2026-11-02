import { buildDiagnosticLines } from '../capture/capture-diagnostics';
import type { CaptureController } from './capture-controller';

// Live capture metrics over the camera, only when the page URL has ?debug=1 (calibrating thresholds on a
// real phone). Without the flag nothing is created. Browser only

const DEBUG_PARAM = 'debug';
const DEBUG_ENABLED_VALUE = '1';
const OVERLAY_CLASSES =
  'pointer-events-none fixed top-[max(64px,calc(env(safe-area-inset-top)+56px))] left-2 z-[60] max-w-[calc(100vw-16px)] overflow-hidden rounded-md bg-black/75 p-2 font-mono text-[10px] leading-tight whitespace-pre text-white';
const LABEL_WIDTH = 16;

export const isScanDebugEnabled = (): boolean => new URLSearchParams(window.location.search).get(DEBUG_PARAM) === DEBUG_ENABLED_VALUE;

// Returns the cleanup that removes the overlay and stops listening
export const createScanDebugOverlay = (container: HTMLElement, controller: CaptureController): (() => void) => {
  const overlay = document.createElement('pre');
  overlay.className = OVERLAY_CLASSES;
  overlay.setAttribute('aria-hidden', 'true');
  container.append(overlay);
  let frameId = 0;

  const render = (): void => {
    frameId = 0;
    const lines = buildDiagnosticLines(controller.getSession(), Date.now());
    overlay.textContent = lines.map(({ label, value }) => `${label.padEnd(LABEL_WIDTH)}${value}`).join('\n');
  };

  const unsubscribe = controller.subscribe(() => {
    if (!frameId) frameId = requestAnimationFrame(render);
  });
  render();

  return () => {
    unsubscribe();
    cancelAnimationFrame(frameId);
    overlay.remove();
  };
};
