import { CaptureStoreError, type CaptureStore, type StoredPhoto } from './capture-store';

// Resumable photo upload to the BFF (POST /api/scans/{uuid}/photos, Task 6). Reads its work from IndexedDB,
// so a reload or a dropped connection resumes where it stopped and already uploaded photos are skipped

export type UploadOutcome =
  | { kind: 'uploaded' }
  | { kind: 'retry'; retryAfterMs?: number }
  // 400/413/415/422: this photo will never be accepted
  | { kind: 'rejected'; status: number }
  // 401/403: the session is gone, send the owner to /login
  | { kind: 'unauthorized' }
  // 404: the scan no longer exists (or is not this owner's)
  | { kind: 'scan_gone' }
  // 409: the scan stopped accepting photos (already submitted)
  | { kind: 'scan_locked' };

export type UploadPhoto = (photo: StoredPhoto, signal: AbortSignal) => Promise<UploadOutcome>;

export type UploadHaltReason = 'unauthorized' | 'scan_gone' | 'scan_locked';

export type UploadProgress = { uploadedCount: number; totalCount: number; uploadedBytes: number; totalBytes: number };

export type UploadQueueEvent =
  | ({ type: 'progress' } & UploadProgress)
  | { type: 'uploaded'; index: number }
  | { type: 'retrying'; index: number; attempt: number; delayMs: number }
  | { type: 'rejected'; index: number; status: number }
  | { type: 'gave_up'; index: number }
  | { type: 'offline' }
  | { type: 'online' }
  | { type: 'halted'; reason: UploadHaltReason }
  | { type: 'store_error'; error: CaptureStoreError }
  // The run ended; pendingCount 0 means every photo is on the server
  | { type: 'idle'; pendingCount: number };

export type UploadQueueListener = (event: UploadQueueEvent) => void;

export type Connectivity = {
  isOnline: () => boolean;
  subscribe: (onChange: (isOnline: boolean) => void) => () => void;
};

export type UploadQueueOptions = {
  scanUuid: string;
  store: Pick<CaptureStore, 'listPhotos' | 'listPending' | 'markUploaded'>;
  uploadPhoto?: UploadPhoto;
  connectivity?: Connectivity;
  concurrency?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  random?: () => number;
};

export type UploadQueue = {
  // Starts a run, or makes the running one pick up photos added since; also restarts after a halt
  start: () => void;
  // Aborts the in-flight requests; photos stay pending in IndexedDB
  stop: () => void;
  subscribe: (listener: UploadQueueListener) => () => void;
  isRunning: () => boolean;
};

export const UPLOAD_QUEUE_DEFAULTS = {
  concurrency: 2,
  maxAttempts: 8,
  baseDelayMs: 1000,
  maxDelayMs: 30_000,
} as const;

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;
const HTTP_BAD_REQUEST = 400;
const MS_PER_SECOND = 1000;
const RETRY_AFTER_HEADER = 'Retry-After';

export const buildPhotoUploadUrl = (scanUuid: string): string => `/api/scans/${encodeURIComponent(scanUuid)}/photos`;

const parseRetryAfter = (response: Response): number | undefined => {
  const seconds = Number(response.headers.get(RETRY_AFTER_HEADER));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * MS_PER_SECOND : undefined;
};

// Retry only network errors, 429 and 5xx (Task 6 contract); 4xx other than auth/404/409 is final
export const toUploadOutcome = (response: Response): UploadOutcome => {
  if (response.ok) return { kind: 'uploaded' };
  if (response.status === HTTP_UNAUTHORIZED || response.status === HTTP_FORBIDDEN) return { kind: 'unauthorized' };
  if (response.status === HTTP_NOT_FOUND) return { kind: 'scan_gone' };
  if (response.status === HTTP_CONFLICT) return { kind: 'scan_locked' };
  if (response.status === HTTP_TOO_MANY_REQUESTS) return { kind: 'retry', retryAfterMs: parseRetryAfter(response) };
  const isClientError = response.status >= HTTP_BAD_REQUEST && response.status < HTTP_SERVER_ERROR;
  return isClientError ? { kind: 'rejected', status: response.status } : { kind: 'retry' };
};

// Same-origin multipart POST; the browser sets the multipart boundary and the Origin header
export const uploadPhotoToBff: UploadPhoto = async (photo, signal) => {
  const body = new FormData();
  body.append('photo', photo.blob, `${photo.index}.jpg`);
  body.append('index', String(photo.index));
  body.append('ring', photo.ring);
  const response = await fetch(buildPhotoUploadUrl(photo.scanUuid), { method: 'POST', body, credentials: 'same-origin', signal });
  return toUploadOutcome(response);
};

const ALWAYS_ONLINE: Connectivity = { isOnline: () => true, subscribe: () => () => undefined };

const createBrowserConnectivity = (): Connectivity => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return ALWAYS_ONLINE;
  return {
    isOnline: () => navigator.onLine,
    subscribe: (onChange) => {
      const handleOnline = () => onChange(true);
      const handleOffline = () => onChange(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    },
  };
};

// Exponential backoff with "equal jitter": half the step is fixed, half random, so retries never bunch at 0
export const getBackoffDelay = (attempt: number, baseDelayMs: number, maxDelayMs: number, random: () => number): number => {
  const step = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(step / 2 + random() * (step / 2));
};

const isAbortError = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

// Resolves early (not rejects) on abort: the caller checks the signal right after
const sleep = (delayMs: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const handleAbort = (): void => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', handleAbort);
      resolve();
    }, delayMs);
    signal.addEventListener('abort', handleAbort, { once: true });
  });

const dedupeByIndex = (photos: readonly StoredPhoto[]): StoredPhoto[] => [...new Map(photos.map((photo) => [photo.index, photo])).values()];

const summarize = (photos: readonly StoredPhoto[]): UploadProgress => {
  const uploaded = photos.filter(({ uploaded: isUploaded }) => isUploaded);
  const sumBytes = (list: readonly StoredPhoto[]) => list.reduce((sum, { blob }) => sum + blob.size, 0);
  return { uploadedCount: uploaded.length, totalCount: photos.length, uploadedBytes: sumBytes(uploaded), totalBytes: sumBytes(photos) };
};

export const createUploadQueue = (options: UploadQueueOptions): UploadQueue => {
  const { scanUuid, store } = options;
  const uploadPhoto = options.uploadPhoto ?? uploadPhotoToBff;
  const connectivity = options.connectivity ?? createBrowserConnectivity();
  const concurrency = options.concurrency ?? UPLOAD_QUEUE_DEFAULTS.concurrency;
  const maxAttempts = options.maxAttempts ?? UPLOAD_QUEUE_DEFAULTS.maxAttempts;
  const baseDelayMs = options.baseDelayMs ?? UPLOAD_QUEUE_DEFAULTS.baseDelayMs;
  const maxDelayMs = options.maxDelayMs ?? UPLOAD_QUEUE_DEFAULTS.maxDelayMs;
  const random = options.random ?? Math.random;

  const listeners = new Set<UploadQueueListener>();
  // Indexes being sent right now: an index is never sent twice at the same time
  const inFlight = new Set<number>();
  // Indexes given up on (rejected or out of attempts) until the next start()
  const skipped = new Set<number>();
  let controller: AbortController | null = null;
  let isRunning = false;
  let needsRescan = false;
  let haltReason: UploadHaltReason | null = null;
  let isOfflineAnnounced = false;
  let progress: UploadProgress = { uploadedCount: 0, totalCount: 0, uploadedBytes: 0, totalBytes: 0 };

  const emit = (event: UploadQueueEvent): void => {
    listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        // A broken listener must not stop the uploads; report it outside the queue
        queueMicrotask(() => {
          throw error;
        });
      }
    });
  };

  const isHalted = (signal: AbortSignal): boolean => signal.aborted || haltReason !== null;

  const halt = (reason: UploadHaltReason): void => {
    if (haltReason) return;
    haltReason = reason;
    // A rescan asked for before the halt must not restart the run; only a start() after it does
    needsRescan = false;
    controller?.abort();
    emit({ type: 'halted', reason });
  };

  // Both workers can wait at once: announce each change once
  const announceConnectivity = (isOnline: boolean): void => {
    if (isOfflineAnnounced !== isOnline) return;
    isOfflineAnnounced = !isOnline;
    emit({ type: isOnline ? 'online' : 'offline' });
  };

  const waitUntilOnline = (signal: AbortSignal): Promise<void> => {
    if (connectivity.isOnline() || signal.aborted) return Promise.resolve();
    announceConnectivity(false);
    return new Promise((resolve) => {
      const finish = (): void => {
        unsubscribe();
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const unsubscribe = connectivity.subscribe((isOnline) => {
        if (!isOnline) return;
        announceConnectivity(true);
        finish();
      });
      signal.addEventListener('abort', finish, { once: true });
    });
  };

  const markDone = async (photo: StoredPhoto): Promise<void> => {
    await store.markUploaded(scanUuid, photo.index);
    progress = { ...progress, uploadedCount: progress.uploadedCount + 1, uploadedBytes: progress.uploadedBytes + photo.blob.size };
    emit({ type: 'uploaded', index: photo.index });
    emit({ type: 'progress', ...progress });
  };

  const sendOnce = async (photo: StoredPhoto, signal: AbortSignal): Promise<UploadOutcome | null> => {
    try {
      return await uploadPhoto(photo, signal);
    } catch (error) {
      // Aborted by stop()/halt: not a failure. Anything else (TypeError from fetch) is a network error
      return isAbortError(error) || signal.aborted ? null : { kind: 'retry' };
    }
  };

  const scheduleRetry = async (photo: StoredPhoto, attempt: number, outcome: { retryAfterMs?: number }, signal: AbortSignal): Promise<boolean> => {
    if (attempt >= maxAttempts) {
      skipped.add(photo.index);
      emit({ type: 'gave_up', index: photo.index });
      return false;
    }
    const delayMs = outcome.retryAfterMs ?? getBackoffDelay(attempt, baseDelayMs, maxDelayMs, random);
    emit({ type: 'retrying', index: photo.index, attempt, delayMs });
    await sleep(delayMs, signal);
    return true;
  };

  // Attempts only count while online: a dropped connection waits for `online` instead of burning retries
  const uploadWithRetry = async (photo: StoredPhoto, signal: AbortSignal): Promise<void> => {
    let attempt = 0;
    while (!isHalted(signal)) {
      await waitUntilOnline(signal);
      if (isHalted(signal)) return;
      const outcome = await sendOnce(photo, signal);
      if (!outcome) return;
      if (outcome.kind === 'uploaded') return markDone(photo);
      if (outcome.kind === 'rejected') {
        skipped.add(photo.index);
        return emit({ type: 'rejected', index: photo.index, status: outcome.status });
      }
      if (outcome.kind !== 'retry') return halt(outcome.kind);
      if (!connectivity.isOnline()) continue;
      attempt++;
      if (!(await scheduleRetry(photo, attempt, outcome, signal))) return;
    }
  };

  const runWorker = async (work: StoredPhoto[], signal: AbortSignal): Promise<void> => {
    for (let photo = work.shift(); photo && !isHalted(signal); photo = work.shift()) {
      if (inFlight.has(photo.index)) continue;
      inFlight.add(photo.index);
      try {
        await uploadWithRetry(photo, signal);
      } finally {
        inFlight.delete(photo.index);
      }
    }
  };

  // Re-read on every pass, so photos added during the run (review → "Agregar más fotos") are picked up
  const loadWork = async (): Promise<StoredPhoto[]> => {
    needsRescan = false;
    const [photos, pending] = await Promise.all([store.listPhotos(scanUuid), store.listPending(scanUuid)]);
    progress = summarize(photos);
    emit({ type: 'progress', ...progress });
    return dedupeByIndex(pending).filter(({ index }) => !skipped.has(index) && !inFlight.has(index));
  };

  const run = async (signal: AbortSignal): Promise<void> => {
    while (!isHalted(signal)) {
      const work = await loadWork();
      if (work.length === 0) return;
      await Promise.all(Array.from({ length: concurrency }, () => runWorker(work, signal)));
    }
  };

  const reportIdle = async (): Promise<void> => {
    const pending = await store.listPending(scanUuid);
    emit({ type: 'idle', pendingCount: pending.length });
  };

  const reportStoreError = (error: unknown): void => {
    controller?.abort();
    emit({ type: 'store_error', error: error instanceof CaptureStoreError ? error : new CaptureStoreError('transaction_failed', error) });
  };

  const launch = (): void => {
    isRunning = true;
    haltReason = null;
    skipped.clear();
    const runController = new AbortController();
    controller = runController;
    const { signal } = runController;
    run(signal)
      .then(() => {
        isRunning = false;
        // start() arrived after the last read, or after a stop()/halt while this run was still unwinding:
        // go again instead of dropping it
        if (needsRescan) return launch();
        if (isHalted(signal)) return undefined;
        return reportIdle();
      })
      .catch((error: unknown) => {
        isRunning = false;
        reportStoreError(error);
      });
  };

  const start = (): void => {
    if (isRunning) {
      needsRescan = true;
      return;
    }
    launch();
  };

  return {
    start,
    stop: () => {
      needsRescan = false;
      controller?.abort();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isRunning: () => isRunning,
  };
};
