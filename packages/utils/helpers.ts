import { LOCALE } from './constans';

export const formatMoney = (amount: number, currency: 'NIO' | 'USD'): string =>
  new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(amount);

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' }).format(new Date(iso));
