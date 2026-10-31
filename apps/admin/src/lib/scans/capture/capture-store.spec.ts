import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaptureStoreError, openCaptureStore, type CaptureStore, type NewPhoto } from './capture-store';

const SCAN_A = '0b6d2f1e-6a7b-4c8d-9e0f-1a2b3c4d5e6f';
const SCAN_B = '9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const newPhoto = (scanUuid: string, index: number, overrides: Partial<NewPhoto> = {}): NewPhoto => ({
  scanUuid,
  index,
  ring: 'low',
  sector: index,
  headingDegrees: index * 15,
  blob: new Blob([new Uint8Array(100 + index)], { type: 'image/jpeg' }),
  createdAt: 1000 + index,
  ...overrides,
});

const openStores: CaptureStore[] = [];

const open = async (factory: IDBFactory): Promise<CaptureStore> => {
  const store = await openCaptureStore(factory);
  openStores.push(store);
  return store;
};

afterEach(() => {
  openStores.splice(0).forEach((store) => store.close());
  vi.restoreAllMocks();
});

describe('openCaptureStore', () => {
  it('keeps the photos across a close and re-open (a page reload)', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await first.putPhoto(newPhoto(SCAN_A, 1));
    await first.putPhoto(newPhoto(SCAN_A, 0, { ring: 'mid', sector: null, headingDegrees: null }));
    first.close();

    const reopened = await open(factory);
    const photos = await reopened.listPhotos(SCAN_A);

    expect(photos.map(({ index }) => index)).toEqual([0, 1]);
    expect(photos[0]).toMatchObject({ ring: 'mid', sector: null, headingDegrees: null, uploaded: false, createdAt: 1000 });
    expect(photos[1]?.blob.size).toBe(101);
  });

  it('keeps the uploaded flag across a re-open, so listPending skips those photos', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await Promise.all([0, 1, 2].map((index) => first.putPhoto(newPhoto(SCAN_A, index))));
    await first.markUploaded(SCAN_A, 1);
    first.close();

    const reopened = await open(factory);

    expect((await reopened.listPending(SCAN_A)).map(({ index }) => index)).toEqual([0, 2]);
  });

  it('replaces a photo stored again under the same index', async () => {
    const store = await open(new IDBFactory());
    await store.putPhoto(newPhoto(SCAN_A, 0));
    await store.putPhoto(newPhoto(SCAN_A, 0, { ring: 'top' }));

    expect(await store.listPhotos(SCAN_A)).toHaveLength(1);
    expect((await store.listPhotos(SCAN_A))[0]?.ring).toBe('top');
  });

  it('does not resurrect a deleted photo when it is marked uploaded later', async () => {
    const store = await open(new IDBFactory());
    await store.putPhoto(newPhoto(SCAN_A, 0));
    await store.deletePhoto(SCAN_A, 0);
    await store.markUploaded(SCAN_A, 0);

    expect(await store.listPhotos(SCAN_A)).toEqual([]);
  });

  it('clears only its own scan', async () => {
    const store = await open(new IDBFactory());
    await Promise.all([newPhoto(SCAN_A, 0), newPhoto(SCAN_A, 1), newPhoto(SCAN_B, 0)].map((photo) => store.putPhoto(photo)));

    await store.clear(SCAN_A);

    expect(await store.listPhotos(SCAN_A)).toEqual([]);
    expect(await store.listPhotos(SCAN_B)).toHaveLength(1);
  });

  it('reports a quota error as quota_exceeded', async () => {
    const store = await open(new IDBFactory());
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const failure = await store.putPhoto(newPhoto(SCAN_A, 0)).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(CaptureStoreError);
    expect((failure as CaptureStoreError).code).toBe('quota_exceeded');
    vi.restoreAllMocks();
    expect(await store.listPhotos(SCAN_A)).toEqual([]);
  });

  it('fails with unavailable when the browser has no IndexedDB', async () => {
    const failure = await openCaptureStore(undefined).catch((error: unknown) => error);

    expect((failure as CaptureStoreError).code).toBe('unavailable');
  });
});
