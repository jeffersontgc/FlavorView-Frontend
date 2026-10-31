import { DISH_QUERY_PARAM } from '../constants';

// History logic of the dish sheet, kept free of the DOM so it can be tested on its own.
// Tapping a dish pushes `?plato=<slug>` with a marker in history.state, so closing goes back. A sheet the server
// rendered open (a shared link, or a reload) first puts the menu URL under it and pushes the dish URL on top: back
// then closes the sheet and the diner stays on the menu. The marker carries the page load it belongs to: after a
// reload, an entry pushed by the previous load is another document, and going back to it would reload the page.

// Marks the history entries the sheet pushed, and the page load that pushed them
export const HISTORY_STATE_KEY = 'fvDishSheet';
export const HISTORY_LOAD_KEY = 'fvSheetLoad';

export type SheetHistoryState = Record<string, unknown>;
export type CloseNavigation = 'back' | 'replace';
export type PopStateAction = { kind: 'open'; dishSlug: string } | { kind: 'dismiss' };
export type HistoryEntry = { state: SheetHistoryState; url: string };

export const readDishSlug = (href: string, baseHref: string): string | null =>
  new URL(href, baseHref).searchParams.get(DISH_QUERY_PARAM);

// The current URL with (or without) the dish, keeping every other parameter and the hash
export const buildSheetUrl = (currentHref: string, dishSlug: string | null): string => {
  const url = new URL(currentHref);
  if (dishSlug) url.searchParams.set(DISH_QUERY_PARAM, dishSlug);
  else url.searchParams.delete(DISH_QUERY_PARAM);
  return url.toString();
};

// A copy of history.state that is always an object (another script may have stored anything there)
export const toHistoryState = (state: unknown): SheetHistoryState =>
  typeof state === 'object' && state !== null ? { ...state } : {};

const removeSheetMarker = (state: unknown): SheetHistoryState => {
  const { [HISTORY_STATE_KEY]: _dishSlug, [HISTORY_LOAD_KEY]: _loadId, ...rest } = toHistoryState(state);
  return rest;
};

export const buildPushedSheetState = (state: unknown, dishSlug: string, loadId: string): SheetHistoryState => ({
  ...toHistoryState(state),
  [HISTORY_STATE_KEY]: dishSlug,
  [HISTORY_LOAD_KEY]: loadId,
});

export const isPushedSheetState = (state: unknown, loadId: string): boolean => {
  const historyState = toHistoryState(state);
  return typeof historyState[HISTORY_STATE_KEY] === 'string' && historyState[HISTORY_LOAD_KEY] === loadId;
};

export const resolveCloseNavigation = (state: unknown, loadId: string): CloseNavigation =>
  isPushedSheetState(state, loadId) ? 'back' : 'replace';

// For a sheet the server rendered open: the entry that replaces the current one (the menu), and the one pushed on top
// of it (the same dish URL, marked)
export const buildServerOpenEntries = (
  state: unknown,
  currentHref: string,
  dishSlug: string,
  loadId: string,
): { menuEntry: HistoryEntry; sheetEntry: HistoryEntry } => {
  const menuState = removeSheetMarker(state);
  return {
    menuEntry: { state: menuState, url: buildSheetUrl(currentHref, null) },
    sheetEntry: { state: buildPushedSheetState(menuState, dishSlug, loadId), url: currentHref },
  };
};

// Back and forward: the sheet follows the URL; a dish the page does not know closes it
export const resolvePopStateAction = (dishSlug: string | null, knownDishSlugs: ReadonlySet<string>): PopStateAction =>
  dishSlug && knownDishSlugs.has(dishSlug) ? { kind: 'open', dishSlug } : { kind: 'dismiss' };
