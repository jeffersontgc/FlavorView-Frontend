import type { Currency } from '../../../graphql/generated/graphql';
import { CURRENCY_SYMBOLS } from '../format';

// Shared by the server render and the live conversion script: both must print the same text
const LOCALE = 'es-NI';
const WHOLE_FORMAT = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const CENTS_FORMAT = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PRICE_INPUT_DECIMALS = 2;

export type CurrencySettings = { currency: Currency; supportedCurrencies: Currency[]; exchangeRate: number };

// Whole prices read cleaner on cards ("C$ 480"); cents are shown only when there are any
export const formatPrice = (amount: number, currency: Currency): string => {
  const format = Number.isInteger(amount) ? WHOLE_FORMAT : CENTS_FORMAT;
  return `${CURRENCY_SYMBOLS[currency]} ${format.format(amount)}`;
};

// Extra cost of an option, e.g. "+ C$ 25"; free options say so
export const formatAdditionalPrice = (amount: number, currency: Currency): string =>
  amount === 0 ? 'Sin costo' : `+ ${formatPrice(amount, currency)}`;

export const getSecondaryCurrency = ({ currency, supportedCurrencies }: CurrencySettings): Currency | undefined =>
  supportedCurrencies.find((supported) => supported !== currency);

// `exchangeRate` is the amount of the main currency per one unit of the secondary one
export const convertToSecondary = (amount: number, exchangeRate: number): number => amount / exchangeRate;

export const formatConvertedAmount = (amount: number, exchangeRate: number): string =>
  CENTS_FORMAT.format(convertToSecondary(amount, exchangeRate));

export const toMoneyInputValue = (amount: number): string => amount.toFixed(PRICE_INPUT_DECIMALS);

export const getCurrencySymbol = (currency: Currency): string => CURRENCY_SYMBOLS[currency];

const EMPTY_AMOUNT = '—';

// The equivalent of a price as typed in the form: a dash until it is a valid amount
export const formatTypedConversion = (typedAmount: string, exchangeRate: number): string => {
  const amount = Number(typedAmount);
  const isValid = typedAmount.trim() !== '' && Number.isFinite(amount) && amount >= 0;
  return isValid ? formatConvertedAmount(amount, exchangeRate) : EMPTY_AMOUNT;
};
