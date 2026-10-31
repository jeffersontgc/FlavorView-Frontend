// Runs inline in <head>, before the first paint (it cannot wait for the bundled modules): applies the remembered
// currency (localStorage `fv-currency:<slug>`) to <html data-currency>. Every price is rendered in both currencies and
// CSS shows the one matching that attribute, so a remembered US$ never flashes as C$ first.
// Without JavaScript the server value (the main currency) stays.
(() => {
  const script = document.currentScript;
  const storageKey = script && script.dataset.currencyKey;
  const supportedCurrencies = ((script && script.dataset.supportedCurrencies) || '').split(',');
  if (!storageKey) return;
  try {
    const storedCurrency = localStorage.getItem(storageKey);
    if (storedCurrency && supportedCurrencies.includes(storedCurrency)) {
      document.documentElement.setAttribute('data-currency', storedCurrency);
    }
  } catch {
    // Blocked storage: the prices stay in the main currency
  }
})();
