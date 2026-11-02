import type { PhotoRing } from './capture-constants';

// IndexedDB keeps every photo on the phone as soon as it is taken (spec §5), so a reload or a dropped
// connection loses nothing. One object store keyed by [scanUuid, index]

export type StoredPhoto = {
  scanUuid: string;
  index: number;
  ring: PhotoRing;
  sector: number | null;
  headingDegrees: number | null;
  blob: Blob;
  uploaded: boolean;
  createdAt: number;
};

export type NewPhoto = Omit<StoredPhoto, 'uploaded' | 'createdAt'> & { createdAt?: number };

export type CaptureStoreErrorCode = 'quota_exceeded' | 'unavailable' | 'blocked' | 'transaction_failed';

export class CaptureStoreError extends Error {
  readonly code: CaptureStoreErrorCode;

  constructor(code: CaptureStoreErrorCode, cause?: unknown) {
    super(`capture store: ${code}`, { cause });
    this.name = 'CaptureStoreError';
    this.code = code;
  }
}

export type CaptureStore = {
  putPhoto: (photo: NewPhoto) => Promise<void>;
  deletePhoto: (scanUuid: string, index: number) => Promise<void>;
  listPhotos: (scanUuid: string) => Promise<StoredPhoto[]>;
  listPending: (scanUuid: string) => Promise<StoredPhoto[]>;
  markUploaded: (scanUuid: string, index: number) => Promise<void>;
  clear: (scanUuid: string) => Promise<void>;
  close: () => void;
};

export const CAPTURE_DB_NAME = 'fv-scans';
export const CAPTURE_DB_VERSION = 1;
export const PHOTOS_STORE_NAME = 'photos';
const SCAN_UUID_INDEX_NAME = 'by_scan';
const QUOTA_ERROR_NAME = 'QuotaExceededError';

const isQuotaError = (error: unknown): boolean => error instanceof DOMException && error.name === QUOTA_ERROR_NAME;

const toStoreError = (error: unknown): CaptureStoreError =>
  error instanceof CaptureStoreError ? error : new CaptureStoreError(isQuotaError(error) ? 'quota_exceeded' : 'transaction_failed', error);

const requestToPromise = <TResult>(request: IDBRequest<TResult>): Promise<TResult> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toStoreError(request.error));
  });

// Quota errors often surface on the transaction (abort), not on the request: wait for the commit
const transactionDone = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(toStoreError(transaction.error));
    transaction.onerror = () => reject(toStoreError(transaction.error));
  });

const upgradeSchema = (database: IDBDatabase): void => {
  if (database.objectStoreNames.contains(PHOTOS_STORE_NAME)) return;
  const store = database.createObjectStore(PHOTOS_STORE_NAME, { keyPath: ['scanUuid', 'index'] });
  store.createIndex(SCAN_UUID_INDEX_NAME, 'scanUuid', { unique: false });
};

const openDatabase = (factory: IDBFactory): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = factory.open(CAPTURE_DB_NAME, CAPTURE_DB_VERSION);
    request.onupgradeneeded = () => upgradeSchema(request.result);
    request.onsuccess = () => {
      const database = request.result;
      // A newer version opened in another tab: let it upgrade instead of blocking it
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(toStoreError(request.error));
    // Another tab holds an older version open
    request.onblocked = () => reject(new CaptureStoreError('blocked'));
  });

const writeInStore = (database: IDBDatabase, write: (store: IDBObjectStore) => void): Promise<void> => {
  let transaction: IDBTransaction;
  try {
    transaction = database.transaction(PHOTOS_STORE_NAME, 'readwrite');
  } catch (error) {
    return Promise.reject(toStoreError(error));
  }
  const done = transactionDone(transaction);
  try {
    write(transaction.objectStore(PHOTOS_STORE_NAME));
  } catch (error) {
    // The write error is the one reported; the abort that follows would only repeat it
    done.catch(() => undefined);
    transaction.abort();
    return Promise.reject(toStoreError(error));
  }
  return done;
};

const readScanPhotos = async (database: IDBDatabase, scanUuid: string): Promise<StoredPhoto[]> => {
  try {
    const store = database.transaction(PHOTOS_STORE_NAME, 'readonly').objectStore(PHOTOS_STORE_NAME);
    const photos = await requestToPromise<StoredPhoto[]>(store.index(SCAN_UUID_INDEX_NAME).getAll(scanUuid));
    return photos.sort((first, second) => first.index - second.index);
  } catch (error) {
    throw toStoreError(error);
  }
};

const createStore = (database: IDBDatabase): CaptureStore => ({
  putPhoto: (photo) =>
    writeInStore(database, (store) => {
      store.put({ ...photo, uploaded: false, createdAt: photo.createdAt ?? Date.now() } satisfies StoredPhoto);
    }),
  deletePhoto: (scanUuid, index) =>
    writeInStore(database, (store) => {
      store.delete([scanUuid, index]);
    }),
  listPhotos: (scanUuid) => readScanPhotos(database, scanUuid),
  listPending: async (scanUuid) => (await readScanPhotos(database, scanUuid)).filter(({ uploaded }) => !uploaded),
  // Read and write in one transaction, so a concurrent delete cannot be resurrected
  markUploaded: (scanUuid, index) =>
    writeInStore(database, (store) => {
      const request = store.get([scanUuid, index]);
      request.onsuccess = () => {
        const photo: StoredPhoto | undefined = request.result;
        if (photo && !photo.uploaded) store.put({ ...photo, uploaded: true });
      };
    }),
  clear: (scanUuid) =>
    writeInStore(database, (store) => {
      const request = store.index(SCAN_UUID_INDEX_NAME).openKeyCursor(scanUuid);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        store.delete(cursor.primaryKey);
        cursor.continue();
      };
    }),
  close: () => database.close(),
});

const getDefaultFactory = (): IDBFactory | undefined => (typeof indexedDB === 'undefined' ? undefined : indexedDB);

// `factory` is injectable so tests can pass fake-indexeddb
export const openCaptureStore = async (factory: IDBFactory | undefined = getDefaultFactory()): Promise<CaptureStore> => {
  if (!factory) throw new CaptureStoreError('unavailable');
  return createStore(await openDatabase(factory));
};

// Best-effort: asks the browser not to evict the photos under storage pressure
export const requestPersistentStorage = async (): Promise<boolean> => {
  try {
    return typeof navigator !== 'undefined' && navigator.storage?.persist ? await navigator.storage.persist() : false;
  } catch {
    // Refusing persistence is a normal answer (Safari, private mode): the photos still go to IndexedDB
    return false;
  }
};
