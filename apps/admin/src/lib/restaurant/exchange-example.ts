import type { Currency } from '../../../graphql/generated/graphql';
import { CURRENCY_SYMBOLS } from '../format';

const RATE_FORMAT = new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const EMPTY_EXCHANGE_EXAMPLE = 'Elige dos monedas y escribe la tasa para ver un ejemplo';

type ExchangeInput = { currency: string; supportedCurrencies: string[]; exchangeRate: string };

const isCurrency = (value: string): value is Currency => Object.hasOwn(CURRENCY_SYMBOLS, value);

// `exchangeRate` is the amount of the main currency per one unit of the secondary one: "1 US$ = C$ 36.62".
// Shared by the server render and the live script so both print the same text
export const buildExchangeExample = ({ currency, supportedCurrencies, exchangeRate }: ExchangeInput): string => {
  const rate = Number(exchangeRate);
  const secondary = supportedCurrencies.find((supported) => supported !== currency);
  if (!isCurrency(currency) || !secondary || !isCurrency(secondary)) return EMPTY_EXCHANGE_EXAMPLE;
  if (exchangeRate.trim() === '' || !Number.isFinite(rate) || rate <= 0) return EMPTY_EXCHANGE_EXAMPLE;
  return `1 ${CURRENCY_SYMBOLS[secondary]} = ${CURRENCY_SYMBOLS[currency]} ${RATE_FORMAT.format(rate)}`;
};
