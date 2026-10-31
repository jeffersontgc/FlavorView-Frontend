// Runs inline right after the splash element. requestAnimationFrame fires just before the first frame that paints the
// splash (never while the CSS still blocks rendering), so its time is when the diner starts seeing it: the 600 ms
// minimum of splash.ts counts from this mark. A first paint later than `latestPaintMs` (navigation time) could not
// show the splash for 600 ms before the 2.5 s cap, so the splash is removed in that same frame, before it is painted.
(() => {
  const root = document.documentElement;
  const script = document.currentScript;
  if (root.getAttribute('data-splash') !== 'on' || !script) return;
  const latestPaintMs = Number(script.dataset.latestPaintMs);
  const paintMark = script.dataset.paintMark;
  requestAnimationFrame(() => {
    if (performance.now() > latestPaintMs) {
      root.removeAttribute('data-splash');
      return;
    }
    performance.mark(paintMark);
  });
})();
