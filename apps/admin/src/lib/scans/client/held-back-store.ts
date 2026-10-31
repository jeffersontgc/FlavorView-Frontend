import type { CaptureStore } from '../capture/capture-store';
import type { UploadQueueOptions } from '../capture/upload-queue';

// The upload runs while the owner is still capturing (so review is quick), but the newest photo is held back
// until the next one: "Deshacer" can only drop a photo the server does not have yet. Pure

export const createHeldBackStore = (
  store: Pick<CaptureStore, 'listPhotos' | 'listPending' | 'markUploaded'>,
  getHeldIndex: () => number | null,
): UploadQueueOptions['store'] => ({
  listPhotos: (scanUuid) => store.listPhotos(scanUuid),
  markUploaded: (scanUuid, index) => store.markUploaded(scanUuid, index),
  listPending: async (scanUuid) => {
    const pending = await store.listPending(scanUuid);
    const heldIndex = getHeldIndex();
    return heldIndex === null ? pending : pending.filter(({ index }) => index !== heldIndex);
  },
});
