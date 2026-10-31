import { openCaptureStore, type CaptureStore } from '../capture/capture-store';
import { SCAN_FLOW_DATA_ID, type ScanFlowBootstrap } from '../scan-flow-plan';
import { queryPart, queryParts } from './dom-parts';
import { createCaptureFlow, toStartFailureMessage } from './scan-capture-flow';
import { buildLoginPath, createViewSwitcher, type ScanFlowContext, type ScanViewName } from './scan-flow-context';
import { createOutcomeFlow } from './scan-outcome-flow';
import { isCaptureCapable } from './scan-device';

// Entry point of the scan page (steps 2 → 7 as client views). Picks the first screen from the server's plan
// and wires the tips, the capture and the outcome together. Browser only

// "No volver a mostrar": the tips are skipped on this phone from then on
const SKIP_TIPS_STORAGE_KEY = 'fv-scan-skip-tips';
const SKIP_TIPS_VALUE = '1';
const HOW_TO_VIEW: ScanViewName = 'howto';

const readBootstrap = (): ScanFlowBootstrap => {
  const script = document.getElementById(SCAN_FLOW_DATA_ID);
  if (!script?.textContent) throw new Error('Scan page: missing bootstrap data');
  return JSON.parse(script.textContent) as ScanFlowBootstrap;
};

const shouldSkipTips = (): boolean => {
  try {
    return window.localStorage.getItem(SKIP_TIPS_STORAGE_KEY) === SKIP_TIPS_VALUE;
  } catch {
    // Storage blocked (private mode): the tips are simply shown again
    return false;
  }
};

const rememberSkipTips = (): void => {
  try {
    window.localStorage.setItem(SKIP_TIPS_STORAGE_KEY, SKIP_TIPS_VALUE);
  } catch {
    // Storage blocked: the preference is not kept, which only means the tips show next time
  }
};

const isScanViewName = (value: string | undefined): value is ScanViewName =>
  Boolean(value && document.querySelector(`[data-scan-view="${value}"]`));

export const initScanFlow = (): void => {
  const root = document.querySelector<HTMLElement>('[data-scan-flow]');
  if (!root) return;
  const bootstrap = readBootstrap();
  const showView = createViewSwitcher(root);
  const errorMessage = queryPart(root, '[data-scan-error-message]', HTMLElement);
  const errorRetry = queryPart(root, '[data-scan-error-retry]', HTMLButtonElement);
  const skipTips = queryPart(root, '[data-scan-skip-tips]', HTMLInputElement);
  let storePromise: Promise<CaptureStore> | null = null;
  let retryAfterError: () => void = () => window.location.reload();

  const getStore = (): Promise<CaptureStore> => {
    storePromise ??= openCaptureStore();
    // A failed open (another tab, private mode) is tried again next time instead of staying broken
    storePromise.catch(() => {
      storePromise = null;
    });
    return storePromise;
  };

  const showError = (message: string, retry?: () => void): void => {
    errorMessage.textContent = message;
    retryAfterError = retry ?? (() => window.location.reload());
    showView('error');
  };

  const startFresh = (): void => {
    if (!isCaptureCapable()) return showView('desktop');
    showView(shouldSkipTips() ? HOW_TO_VIEW : 'prepare');
  };

  const context: ScanFlowContext = {
    bootstrap,
    showView,
    showError,
    goToLogin: () => window.location.assign(buildLoginPath()),
    startFresh,
    showProcessing: (snapshot) => outcome.showProcessing(snapshot),
    getStore,
  };
  const capture = createCaptureFlow(root, context);
  const outcome = createOutcomeFlow(root, context);

  queryParts(root, '[data-scan-go]', HTMLElement).forEach((button) =>
    button.addEventListener('click', () => {
      const target = button.dataset.scanGo;
      if (target === HOW_TO_VIEW && skipTips.checked) rememberSkipTips();
      if (isScanViewName(target)) showView(target);
    }),
  );
  queryPart(root, '[data-scan-open-camera]', HTMLButtonElement).addEventListener('click', capture.openNewScan);
  errorRetry.addEventListener('click', () => retryAfterError());

  const { scan, view } = bootstrap;
  if (view === 'start' || !scan) return startFresh();
  if (view === 'processing') return outcome.showProcessing(scan);
  if (view === 'result') return outcome.showResult(scan);
  if (view === 'failed') return outcome.showFailed(scan);
  // An unfinished scan lives on the phone that took it: a computer gets screen D
  if (!isCaptureCapable()) return showView('desktop');
  capture.showResume(scan).catch((error: unknown) => showError(toStartFailureMessage(error)));
};

