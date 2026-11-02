import type { MenuCurrency } from '../menu-view';
import { getDisplayCurrency, isSupportedCurrency, setDisplayCurrency, subscribeToCurrency } from './currency';

const MENU_SELECTOR = '[data-corner-menu]';
const BUTTON_SELECTOR = '[data-corner-menu-button]';
const PANEL_SELECTOR = '[data-corner-menu-panel]';
const ITEM_SELECTOR = '[role="menuitem"], [role="menuitemradio"]';
const CURRENCY_MENU_SELECTOR = '[data-currency-menu]';
const CURRENCY_OPTION_SELECTOR = 'button[data-currency]';

type FocusTarget = 'first' | 'last' | null;

const getItems = (panel: HTMLElement): HTMLElement[] => Array.from(panel.querySelectorAll<HTMLElement>(ITEM_SELECTOR));

const markCheckedCurrency = (menu: HTMLElement, currency: MenuCurrency): void => {
  menu
    .querySelectorAll<HTMLButtonElement>(CURRENCY_OPTION_SELECTOR)
    .forEach((option) => option.setAttribute('aria-checked', String(option.dataset.currency === currency)));
};

const focusItemByKey = (items: HTMLElement[], key: string): boolean => {
  const index = items.indexOf(document.activeElement as HTMLElement);
  const targets: Record<string, HTMLElement | undefined> = {
    ArrowDown: items[(index + 1) % items.length],
    ArrowUp: items[(index - 1 + items.length) % items.length],
    Home: items[0],
    End: items[items.length - 1],
  };
  const target = targets[key];
  target?.focus();
  return target !== undefined;
};

// Dropdown behaviour of one corner menu: closes on choosing, outside tap, Escape and Tab; arrows walk the options.
// Returns its close function so opening one menu can close the others.
const wireMenu = (menu: HTMLElement, closeOthers: (except: HTMLElement) => void): (() => void) | null => {
  const button = menu.querySelector<HTMLButtonElement>(BUTTON_SELECTOR);
  const panel = menu.querySelector<HTMLElement>(PANEL_SELECTOR);
  if (!button || !panel) return null;

  const close = (): void => {
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };

  const open = (focusTarget: FocusTarget): void => {
    closeOthers(menu);
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    const items = getItems(panel);
    if (focusTarget === 'first') items[0]?.focus();
    if (focusTarget === 'last') items[items.length - 1]?.focus();
  };

  button.addEventListener('click', () => (panel.hidden ? open(null) : close()));
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open(event.key === 'ArrowDown' ? 'first' : 'last');
  });

  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      close();
      return;
    }
    if (focusItemByKey(getItems(panel), event.key)) event.preventDefault();
  });

  // Choosing an option closes the menu (a language link also navigates)
  panel.addEventListener('click', (event) => {
    if (!(event.target as HTMLElement).closest(ITEM_SELECTOR)) return;
    close();
    button.focus();
  });

  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.stopPropagation();
    close();
    button.focus();
  });

  return close;
};

const wireCurrencyMenu = (currencyMenu: HTMLElement): void => {
  markCheckedCurrency(currencyMenu, getDisplayCurrency());
  subscribeToCurrency((selected) => markCheckedCurrency(currencyMenu, selected));
  currencyMenu.querySelectorAll<HTMLButtonElement>(CURRENCY_OPTION_SELECTOR).forEach((option) =>
    option.addEventListener('click', () => {
      const selected = option.dataset.currency;
      if (isSupportedCurrency(selected)) setDisplayCurrency(selected);
    }),
  );
};

// Wires the language and currency menus in the top-right corner of the menu page
// (currency-gate.js already applied the remembered currency to the prices)
export const startCornerMenus = (): void => {
  const menus = Array.from(document.querySelectorAll<HTMLElement>(MENU_SELECTOR));
  if (menus.length === 0) return;

  const closers = new Map<HTMLElement, () => void>();
  const closeOthers = (except: HTMLElement): void =>
    closers.forEach((close, menu) => {
      if (menu !== except) close();
    });

  menus.forEach((menu) => {
    const close = wireMenu(menu, closeOthers);
    if (close) closers.set(menu, close);
  });

  document.addEventListener('pointerdown', (event) => {
    const target = event.target as Node;
    closers.forEach((close, menu) => {
      if (!menu.contains(target)) close();
    });
  });

  const currencyMenu = document.querySelector<HTMLElement>(CURRENCY_MENU_SELECTOR);
  if (currencyMenu) wireCurrencyMenu(currencyMenu);
};
