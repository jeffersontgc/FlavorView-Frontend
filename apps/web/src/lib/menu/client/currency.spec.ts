import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getDisplayCurrency,
  getMoneyContext,
  isSupportedCurrency,
  setDisplayCurrency,
  subscribeToCurrency,
} from './currency';
import currencyGateSource from './currency-gate.js?raw';
import { createFakeRoot, createFakeStorage, runGateScript, type FakeStorage } from './gate-script.test-utils';

const STORAGE_KEY = 'fv-currency:la-casona';
const MENU_ROOT_DATASET = {
  menuSlug: 'la-casona',
  currency: 'NIO',
  exchangeRate: '36.6',
  supportedCurrencies: 'NIO,USD',
};

// The menu root (`[data-menu-slug]`) and <html>, as the server renders them
const stubPage = (htmlDataset: Record<string, string>, storage: FakeStorage): void => {
  const menuRoot = { dataset: { ...MENU_ROOT_DATASET } };
  vi.stubGlobal('document', {
    documentElement: { dataset: htmlDataset },
    querySelector: () => menuRoot,
  });
  vi.stubGlobal('localStorage', storage);
};

describe('currency store', () => {
  let storage: FakeStorage;
  let htmlDataset: Record<string, string>;

  beforeEach(() => {
    storage = createFakeStorage();
    htmlDataset = { currency: 'NIO' };
    stubPage(htmlDataset, storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the money settings the server wrote', () => {
    expect(getMoneyContext()).toEqual({ currency: 'NIO', exchangeRate: 36.6, supportedCurrencies: ['NIO', 'USD'] });
  });

  it('defaults to the main currency', () => {
    expect(getDisplayCurrency()).toBe('NIO');
  });

  it('switches <html data-currency>, remembers the choice per restaurant and notifies', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToCurrency(listener);
    setDisplayCurrency('USD');
    unsubscribe();

    expect(htmlDataset.currency).toBe('USD');
    expect(getDisplayCurrency()).toBe('USD');
    expect(storage.entries.get(STORAGE_KEY)).toBe('USD');
    expect(listener).toHaveBeenCalledWith('USD');
  });

  it('does nothing when the currency is already shown', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToCurrency(listener);
    setDisplayCurrency('NIO');
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
    expect(storage.entries.size).toBe(0);
  });

  it('still switches for this page when storage is blocked', () => {
    stubPage(htmlDataset, createFakeStorage({}, { isBlocked: true }));
    expect(() => setDisplayCurrency('USD')).not.toThrow();
    expect(htmlDataset.currency).toBe('USD');
  });

  it('ignores an unsupported value on <html>', () => {
    htmlDataset.currency = 'EUR';
    expect(getDisplayCurrency()).toBe('NIO');
    expect(isSupportedCurrency('EUR')).toBe(false);
    expect(isSupportedCurrency('USD')).toBe(true);
  });
});

describe('currency gate (inline head script, before the first paint)', () => {
  const dataset = { currencyKey: STORAGE_KEY, supportedCurrencies: 'NIO,USD' };

  it('applies a remembered currency to <html data-currency>', () => {
    const root = createFakeRoot({ 'data-currency': 'NIO' });
    runGateScript(currencyGateSource, { dataset, root, localStorage: createFakeStorage({ [STORAGE_KEY]: 'USD' }) });
    expect(root.attributes.get('data-currency')).toBe('USD');
  });

  it('keeps the main currency without a remembered choice', () => {
    const root = createFakeRoot({ 'data-currency': 'NIO' });
    runGateScript(currencyGateSource, { dataset, root, localStorage: createFakeStorage() });
    expect(root.attributes.get('data-currency')).toBe('NIO');
  });

  it('ignores a stored value the restaurant does not accept', () => {
    const root = createFakeRoot({ 'data-currency': 'NIO' });
    runGateScript(currencyGateSource, {
      dataset: { currencyKey: STORAGE_KEY, supportedCurrencies: 'NIO' },
      root,
      localStorage: createFakeStorage({ [STORAGE_KEY]: 'USD' }),
    });
    expect(root.attributes.get('data-currency')).toBe('NIO');
  });

  it('survives blocked storage', () => {
    const root = createFakeRoot({ 'data-currency': 'NIO' });
    expect(() =>
      runGateScript(currencyGateSource, { dataset, root, localStorage: createFakeStorage({}, { isBlocked: true }) }),
    ).not.toThrow();
    expect(root.attributes.get('data-currency')).toBe('NIO');
  });
});
