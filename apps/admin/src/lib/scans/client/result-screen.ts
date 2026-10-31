import { SCAN_COPY } from '../capture/scan-copy';
import type { ScanSnapshot } from '../scan-snapshot';
import { SCAN_DOM_IDS } from '../scan-screens';
import { queryPart } from './dom-parts';
import { prefersReducedMotion } from './scan-device';

// Screen 7: the model in <model-viewer> (absolute URLs from the API), AR on the owner's table, and
// "Usar en el menú", which asks first when the dish already shows a model. Browser only

type ModelViewerElement = HTMLElement & {
  src: string | null;
  iosSrc: string | null;
  canActivateAR: boolean;
  activateAR: () => Promise<void>;
};

type ProgressDetail = { totalProgress?: number };

const PERCENT = 100;
const AUTO_ROTATE_ATTRIBUTE = 'auto-rotate';
const IOS_SRC_ATTRIBUTE = 'ios-src';

let modelViewerLoad: Promise<unknown> | undefined;

// The 3D library is heavy: downloaded only when a result is shown
const loadModelViewer = (): Promise<unknown> => {
  modelViewerLoad ??= import('@google/model-viewer');
  return modelViewerLoad;
};

const isProgressEvent = (event: Event): event is CustomEvent<ProgressDetail> => event instanceof CustomEvent;

export type ResultHandlers = {
  hasModel: boolean;
  // Resolves to an error message (Spanish) when the model could not be applied
  onApply: () => Promise<string | null>;
};

export type ResultScreen = { show: (snapshot: ScanSnapshot) => void; destroy: () => void };

export const createResultScreen = (root: HTMLElement, handlers: ResultHandlers): ResultScreen => {
  const parts = {
    viewer: queryPart(root, '[data-result-viewer]', HTMLElement) as ModelViewerElement,
    loading: queryPart(root, '[data-result-loading]', HTMLElement),
    progress: queryPart(root, '[data-result-progress]', HTMLElement),
    error: queryPart(root, '[data-result-error]', HTMLElement),
    reload: queryPart(root, '[data-result-reload]', HTMLButtonElement),
    size: queryPart(root, '[data-result-size]', HTMLElement),
    arButton: queryPart(root, '[data-result-ar]', HTMLButtonElement),
    arUnavailable: queryPart(root, '[data-result-ar-unavailable]', HTMLElement),
    alert: queryPart(root, '[data-result-alert]', HTMLElement),
    apply: queryPart(root, '[data-result-apply]', HTMLButtonElement),
    applyLabel: queryPart(root, '[data-result-apply-label]', HTMLElement),
    replaceDialog: queryPart(document, `#${SCAN_DOM_IDS.replaceDialog}`, HTMLDialogElement),
  };
  let snapshot: ScanSnapshot | null = null;

  const setLoading = (isLoading: boolean): void => {
    parts.loading.hidden = !isLoading;
    parts.progress.style.width = '0%';
  };

  const loadModel = (): void => {
    if (!snapshot?.glbUrl) return;
    parts.error.hidden = true;
    parts.arButton.disabled = true;
    setLoading(true);
    if (prefersReducedMotion()) parts.viewer.removeAttribute(AUTO_ROTATE_ATTRIBUTE);
    if (snapshot.usdzUrl) parts.viewer.setAttribute(IOS_SRC_ATTRIBUTE, snapshot.usdzUrl);
    loadModelViewer().then(
      () => {
        if (!snapshot?.glbUrl) return;
        // A new src (or the same one again after an error) starts a fresh load
        parts.viewer.removeAttribute('src');
        parts.viewer.setAttribute('src', snapshot.glbUrl);
      },
      () => handleError(),
    );
  };

  const handleLoad = (): void => {
    setLoading(false);
    parts.error.hidden = true;
    const canUseAr = parts.viewer.canActivateAR;
    parts.arButton.disabled = !canUseAr;
    parts.arUnavailable.hidden = canUseAr;
  };

  const handleError = (): void => {
    setLoading(false);
    parts.error.hidden = false;
    parts.arButton.disabled = true;
  };

  const handleProgress = (event: Event): void => {
    if (!isProgressEvent(event)) return;
    parts.progress.style.width = `${Math.round((event.detail.totalProgress ?? 0) * PERCENT)}%`;
  };

  const showAlert = (message: string | null): void => {
    parts.alert.hidden = !message;
    parts.alert.textContent = message ?? '';
  };

  const apply = async (): Promise<void> => {
    parts.apply.disabled = true;
    parts.apply.setAttribute('aria-busy', 'true');
    parts.applyLabel.textContent = SCAN_COPY.result.applying;
    showAlert(null);
    const errorMessage = await handlers.onApply();
    if (!errorMessage) return;
    parts.apply.disabled = false;
    parts.apply.removeAttribute('aria-busy');
    parts.applyLabel.textContent = SCAN_COPY.result.useInMenu;
    showAlert(errorMessage);
  };

  const handleApplyClick = (): void => {
    if (handlers.hasModel) parts.replaceDialog.showModal();
    else void apply();
  };

  const handleDialogClick = (event: Event): void => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('[data-replace-confirm]')) {
      parts.replaceDialog.close();
      void apply();
    } else if (event.target.closest('[data-replace-cancel]')) parts.replaceDialog.close();
  };

  const handleArClick = (): void => {
    parts.viewer.activateAR().catch(() => {
      parts.arUnavailable.hidden = false;
    });
  };

  parts.viewer.addEventListener('load', handleLoad);
  parts.viewer.addEventListener('error', handleError);
  parts.viewer.addEventListener('progress', handleProgress);
  parts.reload.addEventListener('click', loadModel);
  parts.apply.addEventListener('click', handleApplyClick);
  parts.replaceDialog.addEventListener('click', handleDialogClick);
  parts.arButton.addEventListener('click', handleArClick);

  return {
    show: (next) => {
      snapshot = next;
      parts.size.textContent = next.sizeBytes ? ` · ${SCAN_COPY.result.sizeLine(next.sizeBytes)}` : '';
      loadModel();
    },
    destroy: () => {
      parts.viewer.removeEventListener('load', handleLoad);
      parts.viewer.removeEventListener('error', handleError);
      parts.viewer.removeEventListener('progress', handleProgress);
      parts.reload.removeEventListener('click', loadModel);
      parts.apply.removeEventListener('click', handleApplyClick);
      parts.replaceDialog.removeEventListener('click', handleDialogClick);
      parts.arButton.removeEventListener('click', handleArClick);
    },
  };
};
