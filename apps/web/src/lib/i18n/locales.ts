export const SUPPORTED_LOCALES = ['es', 'en', 'zh', 'ru'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'es';

// Query parameter that picks the language of the page (`?lang=en`)
export const LANGUAGE_QUERY_PARAM = 'lang';

// Each language in its own tongue (accessible name of its option)
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
  zh: '中文',
  ru: 'Русский',
};

// Link to the same page in another language: sets or replaces `?lang=` and keeps the rest of the query
export const buildLanguageHref = (currentUrl: URL, locale: Locale): string => {
  const params = new URLSearchParams(currentUrl.search);
  params.set(LANGUAGE_QUERY_PARAM, locale);
  return `${currentUrl.pathname}?${params.toString()}`;
};

// Cookie that remembers the diner's language (not tracking: it only holds the language code; readable by scripts)
export const LOCALE_COOKIE_NAME = 'fv_lang';
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
