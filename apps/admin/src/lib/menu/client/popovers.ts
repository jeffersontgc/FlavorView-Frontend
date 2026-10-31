// Inline forms in a <details data-popover>: they work without JS; with it they behave like a popover
// (focus the first field on open, close with Escape or a click outside)
export const initPopovers = (): void => {
  const popovers = Array.from(document.querySelectorAll<HTMLDetailsElement>('details[data-popover]'));
  if (popovers.length === 0) return;

  const close = (popover: HTMLDetailsElement, shouldRestoreFocus: boolean) => {
    popover.open = false;
    if (shouldRestoreFocus) popover.querySelector<HTMLElement>('summary')?.focus();
  };

  popovers.forEach((popover) => {
    popover.addEventListener('toggle', () => {
      if (!popover.open) return;
      popover.querySelector<HTMLElement>('input:not([type=hidden]), textarea')?.focus();
    });
    popover.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !popover.open) return;
      event.preventDefault();
      close(popover, true);
    });
  });

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Node)) return;
    const target = event.target;
    popovers.filter((popover) => popover.open && !popover.contains(target)).forEach((popover) => close(popover, false));
  });
};
