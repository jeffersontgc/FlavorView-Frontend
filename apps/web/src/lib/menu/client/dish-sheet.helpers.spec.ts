import { describe, expect, it } from 'vitest';
import {
  HISTORY_LOAD_KEY,
  HISTORY_STATE_KEY,
  buildPushedSheetState,
  buildServerOpenEntries,
  buildSheetUrl,
  isPushedSheetState,
  readDishSlug,
  resolveCloseNavigation,
  resolvePopStateAction,
} from './dish-sheet.helpers';

const MENU_URL = 'https://menu.test/menu/la-casona';
const LOAD_ID = '1730390400000.5';
const EARLIER_LOAD_ID = '1730390000000.1';

describe('dish sheet URL', () => {
  it('reads the dish of a row link relative to the page', () => {
    expect(readDishSlug('?plato=churrasco', MENU_URL)).toBe('churrasco');
    expect(readDishSlug('?plato=a%20b', MENU_URL)).toBe('a b');
    expect(readDishSlug(MENU_URL, MENU_URL)).toBeNull();
  });

  it('adds and removes the dish, keeping other parameters and the hash', () => {
    expect(buildSheetUrl(`${MENU_URL}?utm=qr#entradas`, 'churrasco')).toBe(`${MENU_URL}?utm=qr&plato=churrasco#entradas`);
    expect(buildSheetUrl(`${MENU_URL}?utm=qr&plato=churrasco`, null)).toBe(`${MENU_URL}?utm=qr`);
    expect(buildSheetUrl(`${MENU_URL}?plato=churrasco`, null)).toBe(MENU_URL);
  });

  it('replaces the dish of an open sheet instead of adding a second one', () => {
    expect(buildSheetUrl(`${MENU_URL}?plato=vigoron`, 'churrasco')).toBe(`${MENU_URL}?plato=churrasco`);
  });
});

describe('dish sheet history', () => {
  it('marks the pushed entry with its page load and keeps whatever state was there', () => {
    expect(buildPushedSheetState({ scroll: 10 }, 'churrasco', LOAD_ID)).toEqual({
      scroll: 10,
      [HISTORY_STATE_KEY]: 'churrasco',
      [HISTORY_LOAD_KEY]: LOAD_ID,
    });
    expect(buildPushedSheetState(null, 'churrasco', LOAD_ID)).toEqual({
      [HISTORY_STATE_KEY]: 'churrasco',
      [HISTORY_LOAD_KEY]: LOAD_ID,
    });
    expect(buildPushedSheetState('set by another script', 'churrasco', LOAD_ID)).toEqual({
      [HISTORY_STATE_KEY]: 'churrasco',
      [HISTORY_LOAD_KEY]: LOAD_ID,
    });
  });

  it('goes back when this page load pushed the entry, so back and the X agree', () => {
    const pushed = buildPushedSheetState(null, 'churrasco', LOAD_ID);
    expect(isPushedSheetState(pushed, LOAD_ID)).toBe(true);
    expect(resolveCloseNavigation(pushed, LOAD_ID)).toBe('back');
  });

  it('does not trust an entry pushed before a reload: going back to it would load the page again', () => {
    const pushedBeforeReload = buildPushedSheetState(null, 'churrasco', EARLIER_LOAD_ID);
    expect(isPushedSheetState(pushedBeforeReload, LOAD_ID)).toBe(false);
    expect(resolveCloseNavigation(pushedBeforeReload, LOAD_ID)).toBe('replace');
  });

  it('replaces the URL when there is no marked entry under the sheet', () => {
    expect(isPushedSheetState(null, LOAD_ID)).toBe(false);
    expect(resolveCloseNavigation(null, LOAD_ID)).toBe('replace');
    expect(resolveCloseNavigation({ [HISTORY_STATE_KEY]: 42, [HISTORY_LOAD_KEY]: LOAD_ID }, LOAD_ID)).toBe('replace');
  });

  it('puts the menu under a sheet the server rendered open, so back closes it and stays on the menu', () => {
    const sheetUrl = `${MENU_URL}?utm=qr&plato=churrasco#entradas`;
    const { menuEntry, sheetEntry } = buildServerOpenEntries(
      { other: 1, [HISTORY_STATE_KEY]: 'churrasco', [HISTORY_LOAD_KEY]: EARLIER_LOAD_ID },
      sheetUrl,
      'churrasco',
      LOAD_ID,
    );
    expect(menuEntry).toEqual({ state: { other: 1 }, url: `${MENU_URL}?utm=qr#entradas` });
    expect(sheetEntry.url).toBe(sheetUrl);
    expect(sheetEntry.state.other).toBe(1);
    expect(resolveCloseNavigation(sheetEntry.state, LOAD_ID)).toBe('back');
  });

  it('follows the URL on back and forward', () => {
    const knownDishSlugs = new Set(['churrasco', 'vigoron']);
    expect(resolvePopStateAction('vigoron', knownDishSlugs)).toEqual({ kind: 'open', dishSlug: 'vigoron' });
    expect(resolvePopStateAction(null, knownDishSlugs)).toEqual({ kind: 'dismiss' });
    expect(resolvePopStateAction('borrado', knownDishSlugs)).toEqual({ kind: 'dismiss' });
  });
});
