import type { ScanSnapshot } from '../scan-snapshot';
import { buildScanStatusPath } from '../scan-paths';

// Screen 6 polls the BFF status endpoint every 5 s, only while the page is visible. Browser only

export const STATUS_POLL_INTERVAL_MS = 5000;

const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const VISIBLE_STATE: DocumentVisibilityState = 'visible';

export type StatusPollHandlers = {
  onSnapshot: (snapshot: ScanSnapshot) => void;
  // Network down or the API unreachable: polling goes on
  onOffline: (isOffline: boolean) => void;
  onUnauthorized: () => void;
  onGone: () => void;
};

type StatusResult =
  | { kind: 'snapshot'; snapshot: ScanSnapshot }
  | { kind: 'offline' }
  | { kind: 'unauthorized' }
  | { kind: 'gone' };

const fetchScanStatus = async (scanUuid: string, signal: AbortSignal): Promise<StatusResult> => {
  try {
    const response = await fetch(buildScanStatusPath(scanUuid), { credentials: 'same-origin', signal });
    if (response.status === HTTP_UNAUTHORIZED) return { kind: 'unauthorized' };
    if (response.status === HTTP_NOT_FOUND) return { kind: 'gone' };
    if (!response.ok) return { kind: 'offline' };
    return { kind: 'snapshot', snapshot: (await response.json()) as ScanSnapshot };
  } catch {
    // fetch only rejects on network failures (or our own abort); both mean "try again later"
    return { kind: 'offline' };
  }
};

export const startStatusPolling = (scanUuid: string, handlers: StatusPollHandlers): (() => void) => {
  let timer = 0;
  let isStopped = false;
  let controller: AbortController | null = null;

  const schedule = (): void => {
    window.clearTimeout(timer);
    if (!isStopped && document.visibilityState === VISIBLE_STATE) timer = window.setTimeout(poll, STATUS_POLL_INTERVAL_MS);
  };

  const handleResult = (result: StatusResult): void => {
    if (isStopped) return;
    if (result.kind === 'unauthorized') return handlers.onUnauthorized();
    if (result.kind === 'gone') return handlers.onGone();
    handlers.onOffline(result.kind === 'offline');
    if (result.kind === 'snapshot') handlers.onSnapshot(result.snapshot);
    schedule();
  };

  const poll = (): void => {
    if (isStopped) return;
    controller?.abort();
    controller = new AbortController();
    void fetchScanStatus(scanUuid, controller.signal).then(handleResult);
  };

  // Coming back to the tab refreshes right away instead of waiting for the next tick
  const handleVisibilityChange = (): void => {
    if (document.visibilityState === VISIBLE_STATE) poll();
    else window.clearTimeout(timer);
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  schedule();

  return () => {
    isStopped = true;
    window.clearTimeout(timer);
    controller?.abort();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
};
