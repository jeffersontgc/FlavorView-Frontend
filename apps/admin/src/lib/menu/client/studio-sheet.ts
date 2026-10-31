// Same value as --breakpoint-studio: below it the inspector is a full-screen sheet
const SHEET_MEDIA_QUERY = '(width < 73.75rem)';

// On a sheet, the focus starts on its title (it covers the page) and Escape goes back like its back link
export const initStudioSheet = (): void => {
  const sheet = document.querySelector<HTMLElement>('[data-studio-sheet]');
  if (!sheet || !window.matchMedia(SHEET_MEDIA_QUERY).matches) return;
  const title = sheet.querySelector<HTMLElement>('[data-sheet-title]');
  const backLink = sheet.querySelector<HTMLAnchorElement>('[data-sheet-back]');

  if (document.activeElement === document.body) title?.focus({ preventScroll: true });

  sheet.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !backLink) return;
    // Escape belongs to an open dialog or popover first
    if (event.target instanceof Element && event.target.closest('dialog[open], details[data-popover][open]')) return;
    backLink.click();
  });
};
