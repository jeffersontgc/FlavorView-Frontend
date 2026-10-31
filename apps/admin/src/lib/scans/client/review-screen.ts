import type { ScanRing } from '../capture/capture-constants';
import { areAllRingsComplete, getOverallCoverage, getPendingUploadCount, getRingCoverage } from '../capture/capture-selectors';
import type { CaptureSession } from '../capture/capture-session-types';
import type { StoredPhoto } from '../capture/capture-store';
import type { UploadQueueEvent } from '../capture/upload-queue';
import { SCAN_COPY } from '../capture/scan-copy';
import { MAX_PLATE_DIAMETER_CM, MIN_PLATE_DIAMETER_CM } from '../scan-constants';
import { RING_ORDER, SCAN_DOM_IDS } from '../scan-screens';
import { queryPart, queryParts } from './dom-parts';

// Screen 5: count, coverage, discarded photos, missing rings, the plate diameter and the upload. Browser only

const PERCENT = 100;
// The mockup shows a strip of thumbnails, not every photo: an even sample of them
const MAX_THUMBNAILS = 18;
const DECIMAL_COMMA = /,/g;

export type UploadView = {
  uploadedBytes: number;
  totalBytes: number;
  uploadedCount: number;
  totalCount: number;
  isOffline: boolean;
  isStalled: boolean;
};

export type ReviewHandlers = {
  onCreate: (plateDiameterCm: number) => void;
  onAddMore: (ring?: ScanRing) => void;
  onRetryUpload: () => void;
};

export type ReviewScreen = {
  render: (session: CaptureSession) => void;
  applyUploadEvent: (event: UploadQueueEvent, session: CaptureSession) => void;
  showPhotos: (photos: readonly StoredPhoto[]) => void;
  showAlert: (message: string | null) => void;
  destroy: () => void;
};

export const INITIAL_UPLOAD_VIEW: UploadView = {
  uploadedBytes: 0,
  totalBytes: 0,
  uploadedCount: 0,
  totalCount: 0,
  isOffline: false,
  isStalled: false,
};

// "27", "27.5" or "27,5" (Spanish keyboards); anything outside 10–60 is refused
export const parsePlateDiameter = (value: string): number | null => {
  const diameter = Number(value.trim().replace(DECIMAL_COMMA, '.'));
  return Number.isFinite(diameter) && diameter >= MIN_PLATE_DIAMETER_CM && diameter <= MAX_PLATE_DIAMETER_CM ? diameter : null;
};

export const sampleEvenly = <TItem>(items: readonly TItem[], count: number): TItem[] => {
  if (items.length <= count) return [...items];
  const step = items.length / count;
  return Array.from({ length: count }, (_, position) => items[Math.floor(position * step)]).filter(
    (item): item is TItem => item !== undefined,
  );
};

// Bytes when the queue reported them, otherwise the photo count (right after a reload)
const getUploadPercent = (upload: UploadView, session: CaptureSession): number => {
  if (upload.totalBytes > 0) return Math.round((upload.uploadedBytes / upload.totalBytes) * PERCENT);
  const total = session.photos.length;
  return total === 0 ? 0 : Math.round(((total - getPendingUploadCount(session)) / total) * PERCENT);
};

export const createReviewScreen = (root: HTMLElement, handlers: ReviewHandlers): ReviewScreen => {
  const parts = {
    count: queryPart(root, '[data-review-count]', HTMLElement),
    coverage: queryPart(root, '[data-review-coverage]', HTMLElement),
    coverageText: queryPart(root, '[data-review-coverage-text]', HTMLElement),
    thumbs: queryPart(root, '[data-review-thumbs]', HTMLElement),
    discarded: queryPart(root, '[data-review-discarded]', HTMLElement),
    missing: queryParts(root, '[data-review-missing]', HTMLElement),
    recapture: queryParts(root, '[data-review-recapture]', HTMLElement),
    uploadTitle: queryPart(root, '[data-review-upload-title]', HTMLElement),
    uploadAmount: queryPart(root, '[data-review-upload-amount]', HTMLElement),
    uploadBar: queryPart(root, '[data-review-upload-bar]', HTMLElement),
    uploadFill: queryPart(root, '[data-review-upload-fill]', HTMLElement),
    uploadNote: queryPart(root, '[data-review-upload-note]', HTMLElement),
    uploadRetry: queryPart(root, '[data-review-upload-retry]', HTMLButtonElement),
    diameter: queryPart(root, `#${SCAN_DOM_IDS.diameterInput}`, HTMLInputElement),
    diameterError: queryPart(root, '[data-review-diameter-error]', HTMLElement),
    alert: queryPart(root, '[data-review-alert]', HTMLElement),
    create: queryPart(root, '[data-review-create]', HTMLButtonElement),
    createLabel: queryPart(root, '[data-review-create-label]', HTMLElement),
    addMore: queryPart(root, '[data-review-add-more]', HTMLButtonElement),
  };
  let upload: UploadView = INITIAL_UPLOAD_VIEW;
  // The field already points at its help text (FormField); the error id is added next to it
  const helpDescription = parts.diameter.getAttribute('aria-describedby') ?? '';
  let thumbnailUrls: string[] = [];

  const renderUpload = (session: CaptureSession): void => {
    const percent = getUploadPercent(upload, session);
    const isDone = getPendingUploadCount(session) === 0 && session.photos.length > 0;
    parts.uploadTitle.textContent = isDone ? SCAN_COPY.review.uploaded : SCAN_COPY.review.uploadingTitle;
    parts.uploadAmount.textContent = SCAN_COPY.review.uploadAmount(upload.uploadedBytes, isDone ? PERCENT : percent);
    parts.uploadFill.style.width = `${isDone ? PERCENT : percent}%`;
    parts.uploadBar.setAttribute('aria-valuenow', String(isDone ? PERCENT : percent));
    const isStalled = upload.isStalled && !isDone;
    parts.uploadNote.textContent = upload.isOffline
      ? SCAN_COPY.review.offline
      : isStalled
        ? SCAN_COPY.review.uploadStalled
        : SCAN_COPY.review.resumable;
    parts.uploadRetry.hidden = !isStalled || upload.isOffline;
  };

  const renderCreateButton = (session: CaptureSession): void => {
    const isSending = session.status === 'uploading';
    const pending = getPendingUploadCount(session);
    parts.create.disabled = isSending;
    parts.create.setAttribute('aria-busy', String(isSending));
    parts.addMore.disabled = isSending;
    parts.createLabel.textContent = !isSending
      ? SCAN_COPY.review.createModel
      : pending > 0
        ? SCAN_COPY.review.waitingUpload(pending)
        : SCAN_COPY.review.creatingModel;
  };

  const render = (session: CaptureSession): void => {
    parts.count.textContent = SCAN_COPY.review.photos(session.photos.length);
    parts.coverageText.textContent = SCAN_COPY.review.coverage(getOverallCoverage(session));
    parts.coverage.dataset.tone = areAllRingsComplete(session) ? 'ok' : 'warn';
    parts.discarded.hidden = session.discardedCount === 0;
    parts.discarded.textContent = SCAN_COPY.review.discarded(session.discardedCount);
    parts.missing.forEach((row) => {
      row.hidden = getRingCoverage(session, row.dataset.reviewMissing as ScanRing).isComplete;
    });
    renderUpload(session);
    renderCreateButton(session);
  };

  const applyUploadEvent = (event: UploadQueueEvent, session: CaptureSession): void => {
    if (event.type === 'progress') upload = { ...upload, ...event, isStalled: false };
    if (event.type === 'offline') upload = { ...upload, isOffline: true };
    if (event.type === 'online') upload = { ...upload, isOffline: false };
    if (event.type === 'gave_up' || event.type === 'rejected') upload = { ...upload, isStalled: true };
    if (event.type === 'idle') upload = { ...upload, isStalled: event.pendingCount > 0 && session.status !== 'capturing' };
    render(session);
  };

  const showPhotos = (photos: readonly StoredPhoto[]): void => {
    thumbnailUrls.forEach((url) => URL.revokeObjectURL(url));
    const sample = sampleEvenly(photos, MAX_THUMBNAILS);
    thumbnailUrls = sample.map(({ blob }) => URL.createObjectURL(blob));
    parts.thumbs.replaceChildren(
      ...thumbnailUrls.map((url) => {
        const item = document.createElement('li');
        const image = document.createElement('img');
        image.src = url;
        image.alt = '';
        image.decoding = 'async';
        image.className = 'aspect-square w-full rounded-md object-cover';
        item.append(image);
        return item;
      }),
    );
  };

  const showAlert = (message: string | null): void => {
    parts.alert.hidden = !message;
    parts.alert.textContent = message ?? '';
  };

  const showDiameterError = (isInvalid: boolean): void => {
    parts.diameterError.hidden = !isInvalid;
    parts.diameter.setAttribute('aria-invalid', String(isInvalid));
    const description = isInvalid ? `${parts.diameterError.id} ${helpDescription}` : helpDescription;
    parts.diameter.setAttribute('aria-describedby', description.trim());
  };

  const handleCreate = (): void => {
    const diameter = parsePlateDiameter(parts.diameter.value);
    showDiameterError(diameter === null);
    if (diameter === null) return parts.diameter.focus();
    showAlert(null);
    handlers.onCreate(diameter);
  };

  const handleRecapture = (event: Event): void => {
    const ring = (event.currentTarget as HTMLElement).dataset.reviewRecapture as ScanRing | undefined;
    if (ring && RING_ORDER.includes(ring)) handlers.onAddMore(ring);
  };

  const handleAddMore = (): void => handlers.onAddMore();
  const handleDiameterInput = (): void => showDiameterError(false);

  parts.create.addEventListener('click', handleCreate);
  parts.addMore.addEventListener('click', handleAddMore);
  parts.uploadRetry.addEventListener('click', handlers.onRetryUpload);
  parts.diameter.addEventListener('input', handleDiameterInput);
  parts.recapture.forEach((button) => button.addEventListener('click', handleRecapture));

  return {
    render,
    applyUploadEvent,
    showPhotos,
    showAlert,
    destroy: () => {
      parts.create.removeEventListener('click', handleCreate);
      parts.addMore.removeEventListener('click', handleAddMore);
      parts.uploadRetry.removeEventListener('click', handlers.onRetryUpload);
      parts.diameter.removeEventListener('input', handleDiameterInput);
      parts.recapture.forEach((button) => button.removeEventListener('click', handleRecapture));
      thumbnailUrls.forEach((url) => URL.revokeObjectURL(url));
    },
  };
};
