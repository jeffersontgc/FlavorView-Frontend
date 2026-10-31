import { buildExchangeExample } from '../exchange-example';

const SUPPORTED_SELECTOR = 'input[name="supportedCurrencies"]';

const getField = <TElement extends HTMLElement>(form: ParentNode, selector: string, type: new () => TElement): TElement | null => {
  const element = form.querySelector(selector);
  return element instanceof type ? element : null;
};

// The example under the exchange rate follows what is typed; the server renders the saved one
const initExchangePreview = (form: HTMLElement): void => {
  const currency = getField(form, '[data-exchange-currency]', HTMLSelectElement);
  const rate = getField(form, '[data-exchange-rate]', HTMLInputElement);
  const output = getField(form, '[data-exchange-output]', HTMLOutputElement);
  const switches = Array.from(form.querySelectorAll<HTMLInputElement>(SUPPORTED_SELECTOR));
  if (!currency || !rate || !output) return;

  const render = (): void => {
    output.value = buildExchangeExample({
      currency: currency.value,
      supportedCurrencies: switches.filter((item) => item.checked).map((item) => item.value),
      exchangeRate: rate.value,
    });
  };

  // The main currency must be accepted: choosing it switches it on
  currency.addEventListener('change', () => {
    switches.forEach((item) => {
      if (item.value === currency.value) item.checked = true;
    });
    render();
  });
  rate.addEventListener('input', render);
  switches.forEach((item) => item.addEventListener('change', render));
};

export const initExchangePreviews = (): void => {
  document.querySelectorAll<HTMLElement>('[data-exchange-form]').forEach(initExchangePreview);
};
