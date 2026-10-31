import { formatTypedConversion } from '../money';

// The equivalent in the other currency follows the price as it is typed (the server renders the saved one)
export const initPriceConversion = (): void => {
  document.querySelectorAll<HTMLInputElement>('input[data-convert-rate]').forEach((input) => {
    const rate = Number(input.dataset.convertRate);
    const output = document.getElementById(input.dataset.convertOutput ?? '');
    if (!(output instanceof HTMLOutputElement) || !(rate > 0)) return;
    input.addEventListener('input', () => {
      output.value = formatTypedConversion(input.value, rate);
    });
  });
};
