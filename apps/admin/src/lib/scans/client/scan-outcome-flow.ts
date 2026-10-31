import { SCAN_COPY } from '../capture/scan-copy';
import { SCAN_ERROR_MESSAGES } from '../scan-errors';
import type { ScanSnapshot } from '../scan-snapshot';
import { queryPart, queryParts } from './dom-parts';
import { createProcessingScreen } from './processing-screen';
import { createResultScreen } from './result-screen';
import { applyScan } from './scan-actions';
import type { ScanFlowContext } from './scan-flow-context';
import { startStatusPolling } from './scan-status-poller';

// Steps 6 and 7 of the page: the processing stages (polled), the result with AR and "Usar en el menú",
// and the failure with "Intentar de nuevo". Browser only

export type OutcomeFlow = {
  showProcessing: (snapshot: ScanSnapshot) => void;
  showResult: (snapshot: ScanSnapshot) => void;
  showFailed: (snapshot: ScanSnapshot) => void;
};

export const createOutcomeFlow = (root: HTMLElement, context: ScanFlowContext): OutcomeFlow => {
  const { bootstrap } = context;
  const processing = createProcessingScreen(queryPart(root, '[data-scan-view="processing"]', HTMLElement));
  const failedReason = queryPart(root, '[data-failed-reason]', HTMLElement);
  let stopPolling: (() => void) | null = null;
  let currentScan: ScanSnapshot | null = null;

  const result = createResultScreen(queryPart(root, '[data-scan-view="result"]', HTMLElement), {
    hasModel: bootstrap.hasModel,
    onApply: async () => {
      if (!currentScan) return SCAN_ERROR_MESSAGES.GENERIC;
      const outcome = await applyScan(currentScan.uuid);
      if (outcome.ok) {
        window.location.assign(bootstrap.backHref);
        return null;
      }
      if (outcome.isUnauthorized) context.goToLogin();
      return outcome.message;
    },
  });

  // "Volver a escanear" / "Intentar de nuevo" only when the per-dish cap and the quota still allow a new scan
  const renderRescan = (): void => {
    queryParts(root, '[data-scan-rescan]', HTMLElement).forEach((button) => {
      button.hidden = !bootstrap.canRescan;
    });
    queryParts(root, '[data-scan-rescan-blocked]', HTMLElement).forEach((note) => {
      note.hidden = bootstrap.canRescan;
      note.textContent = bootstrap.rescanBlockedMessage ?? '';
    });
  };

  const stop = (): void => {
    stopPolling?.();
    stopPolling = null;
  };

  const showResult = (snapshot: ScanSnapshot): void => {
    stop();
    currentScan = snapshot;
    renderRescan();
    result.show(snapshot);
    context.showView('result');
  };

  const showFailed = (snapshot: ScanSnapshot): void => {
    stop();
    currentScan = snapshot;
    failedReason.textContent = snapshot.failureReason ?? SCAN_COPY.result.failedFallback;
    renderRescan();
    context.showView('failed');
  };

  const handleSnapshot = (snapshot: ScanSnapshot): void => {
    currentScan = snapshot;
    if (snapshot.status === 'READY' || snapshot.status === 'APPLIED') return showResult(snapshot);
    if (snapshot.status === 'FAILED') return showFailed(snapshot);
    processing.render(snapshot);
  };

  const showProcessing = (snapshot: ScanSnapshot): void => {
    stop();
    currentScan = snapshot;
    processing.render(snapshot);
    context.showView('processing');
    stopPolling = startStatusPolling(snapshot.uuid, {
      onSnapshot: handleSnapshot,
      onOffline: processing.setOffline,
      onUnauthorized: context.goToLogin,
      onGone: () => {
        stop();
        context.showError(SCAN_ERROR_MESSAGES.NOT_FOUND, () => window.location.reload());
      },
    });
  };

  queryParts(root, '[data-scan-rescan]', HTMLElement).forEach((button) =>
    button.addEventListener('click', () => {
      if (bootstrap.canRescan) context.startFresh();
    }),
  );

  return { showProcessing, showResult, showFailed };
};
