import { CURRENCY_STORAGE_PREFIX } from '../constants';
import type { MenuCurrency, PublicMenu } from '../menu-view';

// Currency the prices are shown in. The server renders every price in both currencies (`[data-for-currency]`) and
// <html data-currency> picks the visible one through CSS: currency-gate.js applies the remembered choice before the
// first paint, and setDisplayCurrency switches it live and remembers it.

type CurrencyListener = (currency: MenuCurrency) => void;
type MoneyContext = Pick<PublicMenu, 'currency' | 'exchangeRate' | 'supportedCurrencies'>;

const MENU_ROOT_SELECTOR = '[data-menu-slug]';

const listeners = new Set<CurrencyListener>();

const readMenuRoot = (): HTMLElement | null => document.querySelector<HTMLElement>(MENU_ROOT_SELECTOR);

const isMenuCurrency = (value: string | null | undefined, supported: readonly string[]): value is MenuCurrency =>
  typeof value === 'string' && supported.includes(value);

// Money settings the server wrote on the menu root (data-currency, data-exchange-rate, data-supported-currencies)
export const getMoneyContext = (): MoneyContext => {
  const { currency = '', exchangeRate = '', supportedCurrencies = '' } = readMenuRoot()?.dataset ?? {};
  const supported = supportedCurrencies.split(',').filter(Boolean) as MenuCurrency[];
  return {
    currency: currency as MenuCurrency,
    exchangeRate: Number(exchangeRate),
    supportedCurrencies: supported,
  };
};

const readStorageKey = (): string => `${CURRENCY_STORAGE_PREFIX}${readMenuRoot()?.dataset.menuSlug ?? ''}`;

const storeCurrency = (currency: MenuCurrency): void => {
  try {
    localStorage.setItem(readStorageKey(), currency);
  } catch {
    // Blocked storage: the choice lasts for this page only
  }
};

export const getDisplayCurrency = (): MenuCurrency => {
  const context = getMoneyContext();
  const shown = document.documentElement.dataset.currency;
  return isMenuCurrency(shown, context.supportedCurrencies) ? shown : context.currency;
};

export const setDisplayCurrency = (currency: MenuCurrency): void => {
  if (currency === getDisplayCurrency()) return;
  document.documentElement.dataset.currency = currency;
  storeCurrency(currency);
  listeners.forEach((listener) => listener(currency));
};

export const subscribeToCurrency = (listener: CurrencyListener): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isSupportedCurrency = (value: string | undefined): value is MenuCurrency =>
  isMenuCurrency(value, getMoneyContext().supportedCurrencies);
