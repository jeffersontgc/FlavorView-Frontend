import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openCaptureStore, type CaptureStore, type StoredPhoto } from './capture-store';
import {
  buildPhotoUploadUrl,
  createUploadQueue,
  getBackoffDelay,
  toUploadOutcome,
  uploadPhotoToBff,
  type Connectivity,
  type UploadOutcome,
  type UploadPhoto,
  type UploadQueue,
  type UploadQueueEvent,
  type UploadQueueOptions,
} from './upload-queue';

const SCAN_UUID = '3e2d1c0b-9a8f-4e7d-8c6b-5a4f3e2d1c0b';

type QueueStore = UploadQueueOptions['store'];

const storedPhoto = (index: number, uploaded = false): StoredPhoto => ({
  scanUuid: SCAN_UUID,
  index,
  ring: 'low',
  sector: index,
  headingDegrees: index * 15,
  blob: new Blob([new Uint8Array(10)], { type: 'image/jpeg' }),
  uploaded,
  createdAt: index,
});

// In-memory stand-in for the IndexedDB store
const createMemoryStore = (photos: StoredPhoto[]): QueueStore & { photos: StoredPhoto[] } => {
  const state = { photos: photos.map((photo) => ({ ...photo })) };
  return {
    get photos() {
      return state.photos;
    },
    listPhotos: async () => state.photos.map((photo) => ({ ...photo })),
    listPending: async () => state.photos.filter(({ uploaded }) => !uploaded).map((photo) => ({ ...photo })),
    markUploaded: async (_scanUuid, index) => {
      state.photos = state.photos.map((photo) => (photo.index === index ? { ...photo, uploaded: true } : photo));
    },
  };
};

type PendingUpload = { index: number; resolve: (outcome: UploadOutcome) => void; reject: (error: unknown) => void };

// Uploads that wait until the test answers them; an abort rejects like fetch does
const createControlledUploader = () => {
  const pending: PendingUpload[] = [];
  const sentIndexes: number[] = [];
  const inFlight = new Set<number>();
  let maxConcurrent = 0;
  let wasIndexDoubled = false;
  const uploadPhoto = (photo: StoredPhoto, signal: AbortSignal): Promise<UploadOutcome> =>
    new Promise<UploadOutcome>((resolve, reject) => {
      sentIndexes.push(photo.index);
      if (inFlight.has(photo.index)) wasIndexDoubled = true;
      inFlight.add(photo.index);
      maxConcurrent = Math.max(maxConcurrent, inFlight.size);
      const upload: PendingUpload = { index: photo.index, resolve, reject };
      const handleAbort = (): void => {
        pending.splice(pending.indexOf(upload), 1);
        reject(new DOMException('aborted', 'AbortError'));
      };
      signal.addEventListener('abort', handleAbort, { once: true });
      pending.push(upload);
    }).finally(() => inFlight.delete(photo.index));
  const answer = async (index: number, outcome: UploadOutcome): Promise<void> => {
    await vi.waitFor(() => expect(pending.some((upload) => upload.index === index)).toBe(true));
    const position = pending.findIndex((upload) => upload.index === index);
    pending.splice(position, 1)[0]?.resolve(outcome);
  };
  return {
    uploadPhoto,
    answer,
    sentIndexes,
    pending,
    getMaxConcurrent: () => maxConcurrent,
    wasIndexDoubled: () => wasIndexDoubled,
  };
};

const createConnectivity = (isInitiallyOnline: boolean) => {
  let isOnline = isInitiallyOnline;
  const listeners = new Set<(isOnline: boolean) => void>();
  const connectivity: Connectivity = {
    isOnline: () => isOnline,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
  const setOnline = (value: boolean): void => {
    isOnline = value;
    listeners.forEach((listener) => listener(value));
  };
  return { connectivity, setOnline };
};

const queues: UploadQueue[] = [];

const startQueue = (options: Omit<UploadQueueOptions, 'scanUuid'>) => {
  const queue = createUploadQueue({ scanUuid: SCAN_UUID, baseDelayMs: 1, maxDelayMs: 2, random: () => 0, ...options });
  queues.push(queue);
  const events: UploadQueueEvent[] = [];
  queue.subscribe((event) => events.push(event));
  const waitForEvent = <TType extends UploadQueueEvent['type']>(type: TType) =>
    vi.waitFor(() => {
      const event = events.find((candidate) => candidate.type === type);
      expect(event).toBeDefined();
      return event as Extract<UploadQueueEvent, { type: TType }>;
    });
  queue.start();
  return { queue, events, waitForEvent };
};

const always = (outcome: UploadOutcome) => vi.fn<UploadPhoto>(async () => outcome);

afterEach(() => {
  queues.splice(0).forEach((queue) => queue.stop());
  vi.restoreAllMocks();
});

describe('createUploadQueue: resume and dedupe', () => {
  it('uploads every pending photo, marks it and ends idle with nothing pending', async () => {
    const store = createMemoryStore([storedPhoto(0), storedPhoto(1), storedPhoto(2)]);
    const { events, waitForEvent } = startQueue({ store, uploadPhoto: always({ kind: 'uploaded' }) });

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 0 });
    expect(store.photos.every(({ uploaded }) => uploaded)).toBe(true);
    expect(events.filter(({ type }) => type === 'progress').at(-1)).toEqual({
      type: 'progress',
      uploadedCount: 3,
      totalCount: 3,
      uploadedBytes: 30,
      totalBytes: 30,
    });
  });

  it('skips photos that are already uploaded', async () => {
    const uploadPhoto = always({ kind: 'uploaded' });
    const store = createMemoryStore([storedPhoto(0, true), storedPhoto(1), storedPhoto(2, true)]);
    const { waitForEvent } = startQueue({ store, uploadPhoto });

    await waitForEvent('idle');

    expect(uploadPhoto.mock.calls.map(([photo]) => photo.index)).toEqual([1]);
  });

  it('resumes from IndexedDB in a new queue after a reload, sending only what is missing', async () => {
    const factory = new IDBFactory();
    const firstStore = await openCaptureStore(factory);
    await Promise.all([0, 1, 2, 3].map((index) => firstStore.putPhoto(storedPhoto(index))));
    const firstUploader = createControlledUploader();
    const first = startQueue({ store: firstStore, uploadPhoto: firstUploader.uploadPhoto, concurrency: 1 });
    await firstUploader.answer(0, { kind: 'uploaded' });
    await first.waitForEvent('uploaded');
    // The page reloads while photo 1 is in flight
    first.queue.stop();
    firstStore.close();

    const reopened: CaptureStore = await openCaptureStore(factory);
    const resumedUpload = always({ kind: 'uploaded' });
    const second = startQueue({ store: reopened, uploadPhoto: resumedUpload });
    await second.waitForEvent('idle');

    expect(resumedUpload.mock.calls.map(([photo]) => photo.index).sort()).toEqual([1, 2, 3]);
    expect(await reopened.listPending(SCAN_UUID)).toEqual([]);
    reopened.close();
  });

  it('runs at most 2 uploads at once and never sends the same index twice at the same time', async () => {
    const store = createMemoryStore([0, 1, 2, 3, 4].map((index) => storedPhoto(index)));
    const uploader = createControlledUploader();
    const { queue, waitForEvent } = startQueue({ store, uploadPhoto: uploader.uploadPhoto });

    await vi.waitFor(() => expect(uploader.pending).toHaveLength(2));
    // A new photo arrives and the UI nudges the queue twice while 0 and 1 are in flight
    store.photos.push(storedPhoto(5));
    queue.start();
    queue.start();
    for (const index of [0, 1, 2, 3, 4, 5]) await uploader.answer(index, { kind: 'uploaded' });
    await waitForEvent('idle');

    expect(uploader.getMaxConcurrent()).toBe(2);
    expect(uploader.wasIndexDoubled()).toBe(false);
    expect([...uploader.sentIndexes].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('restarts when start() follows stop() before the aborted run has unwound', async () => {
    const store = createMemoryStore([storedPhoto(0)]);
    const uploader = createControlledUploader();
    const { queue } = startQueue({ store, uploadPhoto: uploader.uploadPhoto });
    await vi.waitFor(() => expect(uploader.pending).toHaveLength(1));

    queue.stop();
    queue.start();

    await vi.waitFor(() => expect(uploader.sentIndexes).toEqual([0, 0]));
    await uploader.answer(0, { kind: 'uploaded' });
    await vi.waitFor(() => expect(store.photos[0]?.uploaded).toBe(true));
  });
});

describe('createUploadQueue: failures', () => {
  it.each([
    [{ kind: 'scan_gone' } as const, 'scan_gone'],
    [{ kind: 'unauthorized' } as const, 'unauthorized'],
    [{ kind: 'scan_locked' } as const, 'scan_locked'],
  ])('halts on %o, aborts the sibling upload and keeps the photos pending', async (outcome, reason) => {
    const store = createMemoryStore([storedPhoto(0), storedPhoto(1), storedPhoto(2)]);
    const uploader = createControlledUploader();
    const { events, waitForEvent } = startQueue({ store, uploadPhoto: uploader.uploadPhoto });
    await vi.waitFor(() => expect(uploader.pending).toHaveLength(2));

    await uploader.answer(0, outcome);

    expect(await waitForEvent('halted')).toEqual({ type: 'halted', reason });
    // The sibling (photo 1) was aborted, and photo 2 was never sent
    await vi.waitFor(() => expect(uploader.pending).toHaveLength(0));
    expect(uploader.sentIndexes).toEqual([0, 1]);
    expect(events.filter(({ type }) => type === 'halted')).toHaveLength(1);
    expect(events.some(({ type }) => type === 'idle')).toBe(false);
    expect(store.photos.some(({ uploaded }) => uploaded)).toBe(false);
  });

  it('starts again after a halt when asked', async () => {
    const store = createMemoryStore([storedPhoto(0)]);
    const uploadPhoto = vi
      .fn(async (): Promise<UploadOutcome> => ({ kind: 'uploaded' }))
      .mockResolvedValueOnce({ kind: 'unauthorized' });
    const { queue, events, waitForEvent } = startQueue({ store, uploadPhoto });
    await waitForEvent('halted');
    await vi.waitFor(() => expect(queue.isRunning()).toBe(false));

    queue.start();

    await waitForEvent('idle');
    expect(events.filter(({ type }) => type === 'halted')).toHaveLength(1);
    expect(store.photos[0]?.uploaded).toBe(true);
  });

  it('does not retry a photo the API rejects (413) and leaves it pending', async () => {
    const uploadPhoto = always({ kind: 'rejected', status: 413 });
    const { events, waitForEvent } = startQueue({ store: createMemoryStore([storedPhoto(0)]), uploadPhoto });

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 1 });
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual({ type: 'rejected', index: 0, status: 413 });
  });

  it('retries server errors and network failures, then succeeds', async () => {
    const uploadPhoto = vi
      .fn(async (): Promise<UploadOutcome> => ({ kind: 'uploaded' }))
      .mockResolvedValueOnce({ kind: 'retry' })
      .mockRejectedValueOnce(new TypeError('fetch failed'));
    const store = createMemoryStore([storedPhoto(0)]);
    const { events, waitForEvent } = startQueue({ store, uploadPhoto });

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 0 });
    expect(uploadPhoto).toHaveBeenCalledTimes(3);
    expect(events.filter(({ type }) => type === 'retrying').map((event) => (event as { attempt: number }).attempt)).toEqual([1, 2]);
  });

  it('honours Retry-After on a 429', async () => {
    const uploadPhoto = vi
      .fn(async (): Promise<UploadOutcome> => ({ kind: 'uploaded' }))
      .mockResolvedValueOnce({ kind: 'retry', retryAfterMs: 7 });
    const { events, waitForEvent } = startQueue({ store: createMemoryStore([storedPhoto(0)]), uploadPhoto });

    await waitForEvent('idle');

    expect(events).toContainEqual({ type: 'retrying', index: 0, attempt: 1, delayMs: 7 });
  });

  it('gives up after maxAttempts and keeps the photo pending', async () => {
    const uploadPhoto = always({ kind: 'retry' });
    const { events, waitForEvent } = startQueue({ store: createMemoryStore([storedPhoto(0)]), uploadPhoto, maxAttempts: 3 });

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 1 });
    expect(uploadPhoto).toHaveBeenCalledTimes(3);
    expect(events).toContainEqual({ type: 'gave_up', index: 0 });
  });
});

describe('createUploadQueue: offline', () => {
  it('pauses while offline without spending attempts, then resumes on online', async () => {
    const { connectivity, setOnline } = createConnectivity(false);
    const uploadPhoto = always({ kind: 'uploaded' });
    const store = createMemoryStore([storedPhoto(0), storedPhoto(1)]);
    const { events, waitForEvent } = startQueue({ store, uploadPhoto, connectivity, maxAttempts: 1 });

    await waitForEvent('offline');
    expect(uploadPhoto).not.toHaveBeenCalled();
    setOnline(true);

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 0 });
    expect(events.filter(({ type }) => type === 'offline')).toHaveLength(1);
    expect(events.filter(({ type }) => type === 'online')).toHaveLength(1);
  });

  it('does not count a network failure while offline as an attempt', async () => {
    const { connectivity, setOnline } = createConnectivity(true);
    const uploadPhoto = vi
      .fn(async (): Promise<UploadOutcome> => ({ kind: 'uploaded' }))
      .mockImplementationOnce(async () => {
        setOnline(false);
        throw new TypeError('fetch failed');
      });
    const { events, waitForEvent } = startQueue({ store: createMemoryStore([storedPhoto(0)]), uploadPhoto, connectivity, maxAttempts: 1 });

    await waitForEvent('offline');
    setOnline(true);

    expect(await waitForEvent('idle')).toEqual({ type: 'idle', pendingCount: 0 });
    expect(events.some(({ type }) => type === 'gave_up' || type === 'retrying')).toBe(false);
  });
});

describe('toUploadOutcome', () => {
  it.each([
    [201, { kind: 'uploaded' }],
    [401, { kind: 'unauthorized' }],
    [403, { kind: 'unauthorized' }],
    [404, { kind: 'scan_gone' }],
    [409, { kind: 'scan_locked' }],
    [400, { kind: 'rejected', status: 400 }],
    [413, { kind: 'rejected', status: 413 }],
    [415, { kind: 'rejected', status: 415 }],
    [422, { kind: 'rejected', status: 422 }],
    [500, { kind: 'retry' }],
    [502, { kind: 'retry' }],
    [503, { kind: 'retry' }],
  ])('maps %s to %o', (status, outcome) => {
    expect(toUploadOutcome(new Response(null, { status }))).toEqual(outcome);
  });

  it('turns Retry-After seconds into a delay on a 429', () => {
    expect(toUploadOutcome(new Response(null, { status: 429, headers: { 'Retry-After': '3' } }))).toEqual({ kind: 'retry', retryAfterMs: 3000 });
    expect(toUploadOutcome(new Response(null, { status: 429, headers: { 'Retry-After': 'soon' } }))).toEqual({ kind: 'retry' });
  });
});

describe('getBackoffDelay', () => {
  it('doubles the step per attempt with equal jitter, capped', () => {
    expect(getBackoffDelay(1, 1000, 30_000, () => 0)).toBe(500);
    expect(getBackoffDelay(1, 1000, 30_000, () => 1)).toBe(1000);
    expect(getBackoffDelay(3, 1000, 30_000, () => 0)).toBe(2000);
    expect(getBackoffDelay(10, 1000, 30_000, () => 1)).toBe(30_000);
  });
});

describe('uploadPhotoToBff', () => {
  it('posts a same-origin multipart body with the photo, its index and its ring', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 201 }));

    const outcome = await uploadPhotoToBff({ ...storedPhoto(7), ring: 'top' }, new AbortController().signal);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const body = init?.body as FormData;
    expect(outcome).toEqual({ kind: 'uploaded' });
    expect(url).toBe(buildPhotoUploadUrl(SCAN_UUID));
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin' });
    expect(init?.headers).toBeUndefined();
    expect(body.get('index')).toBe('7');
    expect(body.get('ring')).toBe('top');
    expect(body.get('photo')).toBeInstanceOf(Blob);
  });
});
