import type { MenuCurrency } from '../menu-view';
import { getDisplayCurrency, isSupportedCurrency, setDisplayCurrency, subscribeToCurrency } from './currency';

const SWITCH_SELECTOR = '[data-currency-switch]';
const OPTION_SELECTOR = 'button[data-currency]';

const markPressedOption = (options: HTMLButtonElement[], currency: MenuCurrency): void => {
  options.forEach((option) => option.setAttribute('aria-pressed', String(option.dataset.currency === currency)));
};

// Wires the C$/US$ switch on the cover (currency-gate.js already applied the remembered currency to the prices)
export const startCurrencySwitch = (): void => {
  const currencySwitch = document.querySelector<HTMLElement>(SWITCH_SELECTOR);
  if (!currencySwitch) return;

  const options = Array.from(currencySwitch.querySelectorAll<HTMLButtonElement>(OPTION_SELECTOR));
  markPressedOption(options, getDisplayCurrency());

  subscribeToCurrency((selected) => markPressedOption(options, selected));
  options.forEach((option) =>
    option.addEventListener('click', () => {
      const selected = option.dataset.currency;
      if (isSupportedCurrency(selected)) setDisplayCurrency(selected);
    }),
  );
};
