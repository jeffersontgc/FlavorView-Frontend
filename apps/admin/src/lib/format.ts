import type { Currency } from '../../graphql/generated/graphql';

export const CURRENCY_SYMBOLS: Record<Currency, string> = { NIO: 'C$', USD: 'US$' };

export const pluralize = (count: number, singular: string, plural: string): string =>
  `${count} ${count === 1 ? singular : plural}`;
