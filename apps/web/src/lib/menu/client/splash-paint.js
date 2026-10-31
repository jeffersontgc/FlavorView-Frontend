// Runs inline in <head>, right after splash-gate.js and before the stylesheets (so nothing delays it). A frame callback
// runs just before the browser paints that frame, and none runs while the CSS still blocks rendering: the first one
// that finds the splash in the page is the frame that first paints it. Its time is when the diner starts seeing the
// splash, and splash.ts counts the 600 ms minimum from that mark. A first paint later than `latestPaintMs`
// (navigation time) could not show the splash for 600 ms before the 2.5 s cap: the splash is removed in that same
// callback, before it is ever painted.
(() => {
  const root = document.documentElement;
  const script = document.currentScript;
  if (root.getAttribute('data-splash') !== 'on' || !script) return;
  const latestPaintMs = Number(script.dataset.latestPaintMs);
  const paintMark = script.dataset.paintMark;
  const splashSelector = script.dataset.splashSelector;
  const checkFrame = () => {
    // The page is still arriving and the splash is not in it yet: this frame cannot paint it
    if (!document.querySelector(splashSelector)) {
      requestAnimationFrame(checkFrame);
      return;
    }
    if (performance.now() > latestPaintMs) {
      root.removeAttribute('data-splash');
      return;
    }
    performance.mark(paintMark);
  };
  requestAnimationFrame(checkFrame);
})();
