import type { Locale } from '../../../lib/i18n/locales';
import China from './China.astro';
import Nicaragua from './Nicaragua.astro';
import Russia from './Russia.astro';
import UnitedStates from './UnitedStates.astro';

// Flag of each language: Nicaragua (es), United States (en), China (zh), Russia (ru)
export const LOCALE_FLAGS = {
  es: Nicaragua,
  en: UnitedStates,
  zh: China,
  ru: Russia,
} as const satisfies Record<Locale, unknown>;
