// Runs inline in <head>, before the first paint (it cannot wait for the bundled modules):
// - `data-js` on <html> reveals the controls that need JavaScript (the currency switch);
// - `data-splash="on"` shows the splash on the first load of this restaurant's menu in the session.
// Without JavaScript neither happens: the menu shows directly. If storage is blocked there is no splash either.
// The splash's 2.5 s cap is a CSS animation, so it holds even if splash.ts never runs.
(() => {
  const root = document.documentElement;
  root.setAttribute('data-js', '');
  const storageKey = document.currentScript && document.currentScript.dataset.splashKey;
  if (!storageKey) return;
  try {
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, '1');
    root.setAttribute('data-splash', 'on');
  } catch {
    // Private mode or blocked storage: the menu shows directly
  }
})();
