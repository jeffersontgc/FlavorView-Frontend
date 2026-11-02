import { DISH_QUERY_PARAM } from '../constants';
import {
  buildPushedSheetState,
  buildServerOpenEntries,
  buildSheetUrl,
  isPushedSheetState,
  readDishSlug,
  resolveCloseNavigation,
  resolvePopStateAction,
} from './dish-sheet.helpers';
import { startDishGallery } from './dish-gallery';
import { trackDishView } from './dish-view';
import { startDishViewer } from './dish-viewer';
import { prefersReducedMotion } from './motion';
import { lockPageScroll } from './scroll-lock';
import { attachSheetDrag } from './sheet-drag';

// The dish sheet (a <dialog>). Tapping a dish opens it in place and pushes `?plato=<slug>`, so "back" closes it and
// the menu stays exactly where it was; the X, Esc, the backdrop and a swipe down close it the same way. A deep link
// arrives rendered open by the server: the menu URL is put under it, so back closes it too instead of leaving the page.
const SHEET_SELECTOR = 'dialog[data-dish-sheet]';
const PANEL_SELECTOR = '[data-sheet-panel]';
const CONTENT_SELECTOR = '[data-sheet-content]';
const GRAB_SELECTOR = '[data-sheet-grab]';
const CLOSE_SELECTOR = '[data-sheet-close], [data-sheet-backdrop]';
const INITIAL_FOCUS_SELECTOR = '[data-sheet-close]';
const TEMPLATE_SELECTOR = 'template[data-dish-template]';
const MENU_SELECTOR = '#fv-menu';
// Everything behind the sheet (cover, currency switch, tabs, menu): inert while the sheet is open
const BACKGROUND_SELECTOR = '[data-sheet-background]';
const DISH_LINK_SELECTOR = `a[href^="?${DISH_QUERY_PARAM}="]`;
// Mirrors the panel transition in DishSheet.astro, plus a margin before the dialog really closes
const SHEET_TRANSITION_MS = 300;
const TRANSITION_MARGIN_MS = 50;
// `focusVisible` (not in the TS DOM lib yet; browsers without it ignore it) keeps a load-time focus ring-free
const PAGE_LOAD_FOCUS: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: false };
const ACTION_FOCUS: FocusOptions = { preventScroll: true };

type SheetState = 'closed' | 'entering' | 'open' | 'closing';

const readCurrentDishSlug = (href: string): string | null => readDishSlug(href, window.location.href);

// Unique to this page load: history entries the sheet pushed before a reload belong to another document
const PAGE_LOAD_ID = String(performance.timeOrigin);

// Shared link (or reload) with the sheet open: the menu becomes the entry under it, the dish URL is pushed on top
const placeMenuUnderSheet = (dishSlug: string): void => {
  const { menuEntry, sheetEntry } = buildServerOpenEntries(window.history.state, window.location.href, dishSlug, PAGE_LOAD_ID);
  window.history.replaceState(menuEntry.state, '', menuEntry.url);
  window.history.pushState(sheetEntry.state, '', sheetEntry.url);
};

const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

const readTemplates = (): Map<string, HTMLTemplateElement> =>
  new Map(
    Array.from(document.querySelectorAll<HTMLTemplateElement>(TEMPLATE_SELECTOR), (template) => [
      template.dataset.dishTemplate ?? '',
      template,
    ]),
  );

export const startDishSheet = (): void => {
  const sheet = document.querySelector<HTMLDialogElement>(SHEET_SELECTOR);
  const panel = sheet?.querySelector<HTMLElement>(PANEL_SELECTOR);
  const content = sheet?.querySelector<HTMLElement>(CONTENT_SELECTOR);
  const grab = sheet?.querySelector<HTMLElement>(GRAB_SELECTOR);
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR);
  const background = document.querySelector<HTMLElement>(BACKGROUND_SELECTOR);
  if (!sheet || !panel || !content || !grab || !menu) return;

  const templates = readTemplates();
  const knownDishSlugs = new Set(templates.keys());
  const menuTitle = sheet.dataset.menuTitle ?? document.title;
  const menuSlug = sheet.dataset.menuSlug ?? '';
  let releasePageScroll: (() => void) | null = null;
  let returnFocusTo: HTMLElement | null = null;
  let closeTimer: number | undefined;

  // Opening a dish (a tap, back/forward or a direct link) counts as one view
  const reportView = (dishSlug: string): void => {
    const dishUuid = templates.get(dishSlug)?.dataset.dishUuid;
    if (menuSlug && dishUuid) trackDishView(menuSlug, dishUuid);
  };

  const setState = (state: SheetState): void => {
    sheet.dataset.state = state;
  };

  const findDishLink = (dishSlug: string): HTMLAnchorElement | null =>
    Array.from(menu.querySelectorAll<HTMLAnchorElement>(DISH_LINK_SELECTOR)).find(
      (link) => readCurrentDishSlug(link.href) === dishSlug,
    ) ?? null;

  const releasePage = (): void => {
    releasePageScroll?.();
    releasePageScroll = null;
    if (background) background.inert = false;
    document.title = menuTitle;
  };

  // Shows the sheet as a modal dialog: the page behind is inert, Tab stays inside, and the body is locked
  // `isPageLoad`: a deep link opened by the server; the diner did not act yet, so the X gets focus without a ring
  const present = (isPageLoad = false): void => {
    window.clearTimeout(closeTimer);
    releasePageScroll ??= lockPageScroll();
    if (background) background.inert = true;
    // Server-rendered open: a plain (non-modal) dialog until now
    if (sheet.open && !sheet.matches(':modal')) sheet.close();
    if (!sheet.open) {
      setState(prefersReducedMotion() ? 'open' : 'entering');
      sheet.showModal();
      // Commits the off-screen start, so the panel slides up
      panel.getBoundingClientRect();
    }
    setState('open');
    sheet.querySelector<HTMLElement>(INITIAL_FOCUS_SELECTOR)?.focus(isPageLoad ? PAGE_LOAD_FOCUS : ACTION_FOCUS);
  };

  const openDish = (dishSlug: string, trigger: HTMLElement | null): boolean => {
    const template = templates.get(dishSlug);
    if (!template) return false;
    content.replaceChildren(document.importNode(template.content, true));
    if (template.dataset.dishTitle) document.title = template.dataset.dishTitle;
    panel.scrollTop = 0;
    returnFocusTo = trigger ?? findDishLink(dishSlug);
    present();
    startDishViewer(content);
    startDishGallery(content);
    reportView(dishSlug);
    return true;
  };

  // Runs once the dialog really closed (after the slide down, or when the browser closed it)
  const handleClosed = (): void => {
    if (sheet.open) return;
    content.replaceChildren();
    setState('closed');
    releasePage();
    const target = returnFocusTo;
    returnFocusTo = null;
    if (!target?.isConnected) return;
    const scrollTop = window.scrollY;
    target.focus({ preventScroll: true });
    if (window.scrollY !== scrollTop) window.scrollTo({ top: scrollTop, behavior: 'instant' });
  };

  const dismiss = (): void => {
    if (!sheet.open || sheet.dataset.state === 'closing') return;
    setState('closing');
    // The page goes back to its offset right away: behind the sheet it looks the same, and "back" agrees with it
    releasePage();
    closeTimer = window.setTimeout(
      () => sheet.close(),
      prefersReducedMotion() ? 0 : SHEET_TRANSITION_MS + TRANSITION_MARGIN_MS,
    );
  };

  const requestClose = (): void => {
    // Already on its way out: a second Esc or tap must not go back one more page
    if (!sheet.open || sheet.dataset.state === 'closing') return;
    dismiss();
    if (resolveCloseNavigation(window.history.state, PAGE_LOAD_ID) === 'back') window.history.back();
    else window.history.replaceState(window.history.state, '', buildSheetUrl(window.location.href, null));
  };

  const handleMenuClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || !isPlainClick(event) || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>(DISH_LINK_SELECTOR);
    const dishSlug = link ? readCurrentDishSlug(link.href) : null;
    if (!link || !dishSlug || !templates.has(dishSlug)) return;
    event.preventDefault();
    // Pushed before the lock, so this history entry keeps the menu's real scroll position
    window.history.pushState(
      buildPushedSheetState(window.history.state, dishSlug, PAGE_LOAD_ID),
      '',
      buildSheetUrl(window.location.href, dishSlug),
    );
    openDish(dishSlug, link);
  };

  const handleSheetClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element) || !event.target.closest(CLOSE_SELECTOR)) return;
    event.preventDefault();
    requestClose();
  };

  // Esc: the dialog's cancel; the sheet closes through the same path as the X
  const handleCancel = (event: Event): void => {
    event.preventDefault();
    requestClose();
  };

  // Back and forward: the sheet follows the URL
  const handlePopState = (): void => {
    const action = resolvePopStateAction(readCurrentDishSlug(window.location.href), knownDishSlugs);
    if (action.kind === 'open') openDish(action.dishSlug, null);
    else dismiss();
  };

  menu.addEventListener('click', handleMenuClick);
  sheet.addEventListener('click', handleSheetClick);
  sheet.addEventListener('cancel', handleCancel);
  sheet.addEventListener('close', handleClosed);
  window.addEventListener('popstate', handlePopState);
  attachSheetDrag({ handle: grab, sheet, panel, onDismiss: requestClose });

  if (sheet.open) {
    const dishSlug = readCurrentDishSlug(window.location.href);
    if (dishSlug && !isPushedSheetState(window.history.state, PAGE_LOAD_ID)) placeMenuUnderSheet(dishSlug);
    returnFocusTo = dishSlug ? findDishLink(dishSlug) : null;
    present(true);
    startDishViewer(content);
    startDishGallery(content);
    if (dishSlug) reportView(dishSlug);
  }
};
