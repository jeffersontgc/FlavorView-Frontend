// Full screen, portrait and screen always on while the camera runs (spec §4.4, §5). Every API here is
// optional: iPhones have no fullscreen nor orientation lock, so the page also asks to rotate. Browser only

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'portrait') => Promise<void>;
  unlock?: () => void;
};

const SCREEN_WAKE_LOCK = 'screen';
const RELEASE_EVENT = 'release';
const VISIBLE_STATE: DocumentVisibilityState = 'visible';

const getOrientation = (): LockableOrientation | undefined => (screen.orientation as LockableOrientation | undefined) ?? undefined;

const lockPortrait = async (): Promise<void> => {
  try {
    await getOrientation()?.lock?.('portrait');
  } catch {
    // Not supported or not in fullscreen: the landscape overlay asks the owner to rotate instead
  }
};

// Must be called inside the tap (fullscreen needs a user gesture)
export const enterImmersive = (): void => {
  const root = document.documentElement;
  if (document.fullscreenElement || typeof root.requestFullscreen !== 'function') return;
  root.requestFullscreen({ navigationUI: 'hide' }).then(lockPortrait, () => {
    // Refused (iOS, embedded browsers): the camera still runs in the normal viewport
  });
};

export const exitImmersive = (): void => {
  getOrientation()?.unlock?.();
  if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
    document.exitFullscreen().catch(() => {
      // Already left (the owner swiped it away): nothing to undo
    });
  }
};

export type ScreenWakeLock = { hold: () => void; release: () => void; refresh: () => void };

// The browser drops the lock whenever the tab is hidden: refresh() takes it again when the page is back
export const createScreenWakeLock = (): ScreenWakeLock => {
  let sentinel: WakeLockSentinel | null = null;
  let isWanted = false;

  const acquire = async (): Promise<void> => {
    if (!isWanted || sentinel || !('wakeLock' in navigator) || document.visibilityState !== VISIBLE_STATE) return;
    try {
      sentinel = await navigator.wakeLock.request(SCREEN_WAKE_LOCK);
      sentinel.addEventListener(RELEASE_EVENT, () => {
        sentinel = null;
      });
    } catch {
      // Battery saver or an unsupported browser: the screen may dim, the capture still works
      sentinel = null;
    }
  };

  return {
    hold: () => {
      isWanted = true;
      void acquire();
    },
    release: () => {
      isWanted = false;
      void sentinel?.release();
      sentinel = null;
    },
    refresh: () => void acquire(),
  };
};
