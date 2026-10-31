import { LOGIN_PATH, NEXT_PARAM } from '@flavorview/auth/constants';
import type { CaptureStore } from '../capture/capture-store';
import type { ScanFlowBootstrap } from '../scan-flow-plan';
import type { ScanSnapshot } from '../scan-snapshot';
import { queryParts } from './dom-parts';

// What the parts of the scan page share: the server data, the screen switch and the ways out. Browser only

export type ScanViewName =
  | 'loading'
  | 'error'
  | 'prepare'
  | 'howto'
  | 'camera'
  | 'permission'
  | 'resume'
  | 'review'
  | 'processing'
  | 'result'
  | 'failed'
  | 'desktop';

export type ScanFlowContext = {
  bootstrap: ScanFlowBootstrap;
  showView: (name: ScanViewName) => void;
  showError: (message: string, retry?: () => void) => void;
  goToLogin: () => void;
  // A new scan from the first tip (or screen D on a computer)
  startFresh: () => void;
  showProcessing: (snapshot: ScanSnapshot) => void;
  getStore: () => Promise<CaptureStore>;
};

// Views that move focus to their title when shown, so a screen reader announces the new screen
const FOCUS_TITLE_SELECTOR = 'h1[tabindex="-1"]';

export const buildLoginPath = (): string => `${LOGIN_PATH}?${new URLSearchParams({ [NEXT_PARAM]: window.location.pathname })}`;

export const createViewSwitcher = (root: HTMLElement): ((name: ScanViewName) => void) => {
  const views = queryParts(root, '[data-scan-view]', HTMLElement);
  let current: string | undefined = views.find((view) => !view.hidden)?.dataset.scanView;

  return (name) => {
    if (current === name) return;
    current = name;
    views.forEach((view) => {
      view.hidden = view.dataset.scanView !== name;
    });
    const shown = views.find((view) => view.dataset.scanView === name);
    window.scrollTo(0, 0);
    shown?.querySelector<HTMLElement>(FOCUS_TITLE_SELECTOR)?.focus({ preventScroll: true });
  };
};
