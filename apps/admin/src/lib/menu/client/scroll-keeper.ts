// Picking a dish or saving reloads the studio: the grid stays where the owner was instead of jumping to the top
const STORAGE_KEY = 'fv-studio-scroll';
const MAX_AGE_MS = 10_000;

type SavedScroll = { path: string; y: number; at: number };

const isSavedScroll = (value: unknown): value is SavedScroll =>
  typeof value === 'object' &&
  value !== null &&
  'path' in value &&
  'y' in value &&
  'at' in value &&
  typeof value.path === 'string' &&
  typeof value.y === 'number' &&
  typeof value.at === 'number';

// Storage can be blocked (private mode, policies): the studio works the same, it only scrolls to the top
const readSavedScroll = (): SavedScroll | undefined => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    return isSavedScroll(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const saveScroll = (): void => {
  try {
    const saved: SavedScroll = { path: window.location.pathname, y: window.scrollY, at: Date.now() };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Without storage the next page simply starts at the top
  }
};

export const initScrollKeeper = (root: HTMLElement): void => {
  const saved = readSavedScroll();
  // A field focused on load (the first invalid one) decides the scroll itself
  const hasFocusedField = document.activeElement !== null && document.activeElement !== document.body;
  if (saved && !hasFocusedField && saved.path === window.location.pathname && Date.now() - saved.at < MAX_AGE_MS) {
    window.scrollTo({ top: saved.y, behavior: 'instant' });
  }

  root.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a[data-keep-scroll]')) saveScroll();
  });
  root.addEventListener('submit', saveScroll);
};
