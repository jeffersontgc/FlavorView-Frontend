import { IMAGE_UPLOAD_FIELDS } from '@flavorview/utils/image-upload-constants';
import { isAllowedPhotoUrl } from '@flavorview/utils/schemas/model-url';
import type { Rect, Size } from './crop-math';
import { checkSourceFile, describeUploadFailure, toProgressPercent } from './file-checks';
import { encodeCrop, loadImageFile, type EncodedImage } from './image-encode';
import { buildProgressLabel, IMAGE_UPLOAD_COPY } from './image-upload-copy';
import { sendWithProgress, UploadAbortedError } from './upload-request';

type FieldState = 'empty' | 'filled' | 'busy' | 'error';

type FieldParts = {
  root: HTMLElement;
  urlInput: HTMLInputElement;
  picker: HTMLInputElement;
  dropzone: HTMLButtonElement;
  filled: HTMLElement;
  previewImage: HTMLImageElement;
  previewBroken: HTMLElement;
  busy: HTMLElement;
  progressBar: HTMLElement;
  progressLabel: HTMLElement;
  errorBox: HTMLElement;
  errorMessage: HTMLElement;
  status: HTMLElement;
  cropTemplate: HTMLTemplateElement;
  captureInput: HTMLInputElement | null;
  cameraTemplate: HTMLTemplateElement | null;
};

type FieldConfig = {
  uploadUrl: string;
  kind: string;
  restaurantUuid: string;
  filesUrl: string;
  target: Size;
};

// The URL field changes from outside too (the dish gallery removes a photo, the owner pastes a link)
const VALUE_EVENTS = ['input', 'change'] as const;

const findParts = (root: HTMLElement): FieldParts | undefined => {
  const select = <TElement extends Element>(selector: string) => root.querySelector<TElement>(selector);
  const parts = {
    urlInput: select<HTMLInputElement>('input[data-upload-url]'),
    picker: select<HTMLInputElement>('input[data-upload-file-js]'),
    dropzone: select<HTMLButtonElement>('button[data-upload-pick]'),
    filled: select<HTMLElement>('[data-upload-filled]'),
    previewImage: select<HTMLImageElement>('img[data-upload-preview]'),
    previewBroken: select<HTMLElement>('[data-upload-preview-broken]'),
    busy: select<HTMLElement>('[data-upload-busy]'),
    progressBar: select<HTMLElement>('[data-upload-progress-bar]'),
    progressLabel: select<HTMLElement>('[data-upload-progress-label]'),
    errorBox: select<HTMLElement>('[data-upload-error]'),
    errorMessage: select<HTMLElement>('[data-upload-error-message]'),
    status: select<HTMLElement>('[data-upload-status]'),
    cropTemplate: select<HTMLTemplateElement>('template[data-crop-template]'),
  };
  if (Object.values(parts).some((part) => part === null)) return undefined;
  return {
    root,
    ...(parts as { [Key in keyof typeof parts]: NonNullable<(typeof parts)[Key]> }),
    captureInput: select<HTMLInputElement>('input[data-upload-capture]'),
    cameraTemplate: select<HTMLTemplateElement>('template[data-camera-template]'),
  };
};

const readConfig = (root: HTMLElement): FieldConfig => ({
  uploadUrl: root.dataset.uploadEndpoint ?? '',
  kind: root.dataset.uploadKind ?? '',
  restaurantUuid: root.dataset.restaurantUuid ?? '',
  filesUrl: root.dataset.filesUrl ?? '',
  target: { width: Number(root.dataset.targetWidth), height: Number(root.dataset.targetHeight) },
});

const notifyValueChanged = (input: HTMLInputElement): void => {
  VALUE_EVENTS.forEach((type) => input.dispatchEvent(new Event(type, { bubbles: true })));
};

const isUploadedUrl = (body: unknown): body is { url: string } =>
  typeof body === 'object' && body !== null && typeof (body as { url?: unknown }).url === 'string';

const isCoarsePointer = (): boolean => window.matchMedia('(pointer: coarse)').matches;

const initField = (parts: FieldParts): void => {
  const { root, urlInput, picker, dropzone, filled, previewImage, previewBroken, busy, progressBar, progressLabel } = parts;
  const { errorBox, errorMessage, status, cropTemplate, captureInput, cameraTemplate } = parts;
  const config = readConfig(root);
  const aspectRatio = config.target.width / config.target.height;
  let pending: { encoded: EncodedImage; previewUrl: string } | undefined;
  let abortController: AbortController | undefined;

  const setState = (state: FieldState): void => {
    root.dataset.state = state;
    dropzone.hidden = state !== 'empty';
    filled.hidden = state === 'empty';
    busy.hidden = state !== 'busy';
    errorBox.hidden = state !== 'error';
    root.querySelectorAll<HTMLElement>('[data-upload-when]').forEach((element) => {
      element.hidden = !element.dataset.uploadWhen?.split(' ').includes(state);
    });
  };

  const announce = (message: string): void => {
    status.textContent = message;
  };

  const showPreview = (url: string): void => {
    previewBroken.hidden = true;
    previewImage.hidden = false;
    if (previewImage.getAttribute('src') !== url) previewImage.src = url;
  };

  const releasePending = (): void => {
    if (pending) URL.revokeObjectURL(pending.previewUrl);
    pending = undefined;
  };

  // The state shown for the URL the field holds (after a cancel, a removal from outside, a pasted link)
  const renderFromValue = (): void => {
    const url = urlInput.value.trim();
    if (url === '') return setState('empty');
    setState('filled');
    if (isAllowedPhotoUrl(url, config.filesUrl)) showPreview(url);
    else {
      previewImage.hidden = true;
      previewBroken.hidden = false;
    }
  };

  const showError = (message: string): void => {
    errorMessage.textContent = message;
    setState('error');
    // The retry needs the cropped photo; without it only "Elegir otra" makes sense
    root.querySelectorAll<HTMLElement>('[data-upload-retry]').forEach((button) => {
      button.hidden = !pending;
    });
  };

  const openPicker = (): void => {
    picker.value = '';
    picker.click();
  };

  const upload = async (): Promise<void> => {
    if (!pending) return;
    abortController = new AbortController();
    showPreview(pending.previewUrl);
    progressBar.style.width = '0%';
    progressLabel.textContent = buildProgressLabel(0);
    setState('busy');
    const body = new FormData();
    body.append(IMAGE_UPLOAD_FIELDS.kind, config.kind);
    if (config.restaurantUuid) body.append(IMAGE_UPLOAD_FIELDS.restaurantUuid, config.restaurantUuid);
    body.append(IMAGE_UPLOAD_FIELDS.file, pending.encoded.blob, pending.encoded.fileName);
    try {
      const response = await sendWithProgress({
        url: config.uploadUrl,
        body,
        signal: abortController.signal,
        onProgress: (loaded, total) => {
          const percent = toProgressPercent(loaded, total);
          progressBar.style.width = `${percent}%`;
          progressLabel.textContent = buildProgressLabel(percent);
        },
      });
      if (response.status < 200 || response.status >= 300 || !isUploadedUrl(response.body)) {
        return showError(describeUploadFailure(response.status));
      }
      urlInput.value = response.body.url;
      notifyValueChanged(urlInput);
      releasePending();
      renderFromValue();
      announce(IMAGE_UPLOAD_COPY.uploaded);
    } catch (error) {
      if (!(error instanceof UploadAbortedError)) throw error;
      releasePending();
      renderFromValue();
      announce(IMAGE_UPLOAD_COPY.uploadCanceled);
    } finally {
      abortController = undefined;
    }
  };

  const cropAndUpload = async (file: File): Promise<void> => {
    const check = checkSourceFile(file);
    if (!check.ok) return showError(check.message);
    announce(IMAGE_UPLOAD_COPY.preparing);
    let loaded: Awaited<ReturnType<typeof loadImageFile>>;
    try {
      loaded = await loadImageFile(file);
    } catch {
      return showError(IMAGE_UPLOAD_COPY.unreadable);
    }
    const { image, release } = loaded;
    const source = { width: image.naturalWidth, height: image.naturalHeight };
    const { runCropDialog } = await import('./crop-dialog');
    const returnFocus = dropzone.hidden ? root.querySelector<HTMLElement>('[data-upload-replace]') : dropzone;
    const outcome = await runCropDialog({ template: cropTemplate, imageUrl: image.src, source, aspectRatio, target: config.target, returnFocus });
    if (outcome.kind !== 'use') {
      release();
      if (outcome.kind === 'choose-another') openPicker();
      return;
    }
    await encodeAndUpload(image, source, outcome.crop, release);
  };

  const encodeAndUpload = async (image: HTMLImageElement, source: Size, crop: Rect, release: () => void): Promise<void> => {
    try {
      releasePending();
      const encoded = await encodeCrop(image, source, crop, config.target);
      pending = { encoded, previewUrl: URL.createObjectURL(encoded.blob) };
    } catch {
      return showError(IMAGE_UPLOAD_COPY.unreadable);
    } finally {
      release();
    }
    await upload();
  };

  const handleFile = (file: File | undefined): void => {
    if (!file) return;
    void cropAndUpload(file);
  };

  const openInAppCamera = async (): Promise<void> => {
    if (!cameraTemplate) return;
    const { openCamera } = await import('./camera-screen');
    const outcome = await openCamera({ template: cameraTemplate, aspectRatio, returnFocus: root.querySelector('[data-upload-camera]') });
    if (outcome.kind === 'photo') handleFile(outcome.file);
    else if (outcome.kind === 'gallery') openPicker();
  };

  const handleRemove = (): void => {
    urlInput.value = '';
    notifyValueChanged(urlInput);
    renderFromValue();
    announce(IMAGE_UPLOAD_COPY.removed);
    dropzone.focus();
  };

  // Drag and drop on the whole field (desktop); every action also has a button
  const handleDrop = (event: DragEvent): void => {
    event.preventDefault();
    delete root.dataset.dragging;
    if (root.dataset.state === 'busy') return;
    handleFile(event.dataTransfer?.files[0]);
  };

  root.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files') || root.dataset.state === 'busy') return;
    event.preventDefault();
    root.dataset.dragging = '';
  });
  root.addEventListener('dragleave', (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) delete root.dataset.dragging;
  });
  root.addEventListener('drop', handleDrop);
  dropzone.addEventListener('click', openPicker);
  picker.addEventListener('change', () => handleFile(picker.files?.[0]));
  captureInput?.addEventListener('change', () => handleFile(captureInput.files?.[0]));
  root.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || !root.contains(button)) return;
    if (button.hasAttribute('data-upload-replace') || button.hasAttribute('data-upload-choose-another')) openPicker();
    else if (button.hasAttribute('data-upload-remove')) handleRemove();
    else if (button.hasAttribute('data-upload-cancel')) abortController?.abort();
    else if (button.hasAttribute('data-upload-retry')) void upload();
    else if (button.hasAttribute('data-upload-take-photo')) {
      if (cameraTemplate) void openInAppCamera();
      else captureInput?.click();
    }
  });
  VALUE_EVENTS.forEach((type) =>
    urlInput.addEventListener(type, () => {
      if (root.dataset.state !== 'busy') renderFromValue();
    }),
  );
  previewImage.addEventListener('error', () => {
    if (pending && previewImage.getAttribute('src') === pending.previewUrl) return;
    previewImage.hidden = true;
    previewBroken.hidden = false;
  });

  // With JS the plain file input of the no-JS form goes (it would post the original); the dropzone and the buttons take over
  root.querySelectorAll<HTMLElement>('[data-upload-no-js]').forEach((element) => element.remove());
  root.querySelectorAll<HTMLElement>('[data-upload-needs-js]').forEach((element) => {
    element.hidden = false;
  });
  root.dataset.ready = '';
  if (isCoarsePointer()) root.dataset.touch = '';
  void showCameraButton(root, Boolean(cameraTemplate), Boolean(captureInput));
  renderFromValue();
};

// Only where a camera can be opened at all (hidden on desktops without one)
const hasCamera = async (): Promise<boolean> => {
  if (!navigator.mediaDevices?.getUserMedia || !navigator.mediaDevices.enumerateDevices) return false;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((device) => device.kind === 'videoinput');
  } catch {
    return false;
  }
};

// The camera button: the in-app camera (dish photos) where a camera exists, the system camera (capture) on phones
const showCameraButton = async (root: HTMLElement, hasInAppCamera: boolean, hasCaptureInput: boolean): Promise<void> => {
  let isAvailable = hasCaptureInput && isCoarsePointer();
  if (hasInAppCamera) isAvailable = await hasCamera();
  root.querySelectorAll<HTMLElement>('[data-upload-take-photo]').forEach((button) => {
    button.hidden = !isAvailable;
  });
};

export const initImageUploadFields = (): void => {
  document.querySelectorAll<HTMLElement>('[data-image-upload]:not([data-ready])').forEach((root) => {
    const parts = findParts(root);
    if (parts) initField(parts);
  });
};
