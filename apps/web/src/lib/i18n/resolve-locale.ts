import type { AstroGlobal } from 'astro';
import { DEFAULT_LOCALE, LANGUAGE_QUERY_PARAM, LOCALE_COOKIE_MAX_AGE_SECONDS, LOCALE_COOKIE_NAME, SUPPORTED_LOCALES, type Locale } from './locales';

// Where the language came from: the cache policy depends on it (spec §5.5)
export type LocaleSource = 'query' | 'cookie' | 'accept-language' | 'default';

export type LocaleResolution = { locale: Locale; source: LocaleSource };

type ResolveLocaleInput = {
  queryLang: string | null;
  cookieLang: string | null;
  acceptLanguage: string | null;
};

const DEFAULT_QUALITY = 1;

export const isLocale = (value: string | null | undefined): value is Locale => SUPPORTED_LOCALES.some((locale) => locale === value);

// "zh-CN" -> "zh"; the region never changes the interface language
const getPrimarySubtag = (languageTag: string): string => languageTag.trim().toLowerCase().split('-')[0] ?? '';

// First supported language of an Accept-Language header, by quality (q=0 means "not acceptable")
const pickFromAcceptLanguage = (acceptLanguage: string | null): Locale | null => {
  if (!acceptLanguage) return null;
  const candidates = acceptLanguage
    .split(',')
    .map((entry, position) => {
      const [tag = '', ...parameters] = entry.split(';');
      const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith('q='));
      const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : DEFAULT_QUALITY;
      return { subtag: getPrimarySubtag(tag), quality, position };
    })
    .filter(({ quality }) => Number.isFinite(quality) && quality > 0)
    .sort((first, second) => second.quality - first.quality || first.position - second.position);
  const match = candidates.find(({ subtag }) => isLocale(subtag));
  return match && isLocale(match.subtag) ? match.subtag : null;
};

// `?lang` → cookie `fv_lang` → Accept-Language → Spanish. An unsupported value never wins: the next source decides
export const resolveLocaleWithSource = ({ queryLang, cookieLang, acceptLanguage }: ResolveLocaleInput): LocaleResolution => {
  if (isLocale(queryLang)) return { locale: queryLang, source: 'query' };
  if (isLocale(cookieLang)) return { locale: cookieLang, source: 'cookie' };
  const fromHeader = pickFromAcceptLanguage(acceptLanguage);
  if (fromHeader) return { locale: fromHeader, source: 'accept-language' };
  return { locale: DEFAULT_LOCALE, source: 'default' };
};

export const resolveLocale = (input: ResolveLocaleInput): Locale => resolveLocaleWithSource(input).locale;

// Resolves the language of a request and, when `?lang` picked it, remembers the choice in the cookie
export const resolveRequestLocale = ({ url, cookies, request }: Pick<AstroGlobal, 'url' | 'cookies' | 'request'>): LocaleResolution => {
  const resolution = resolveLocaleWithSource({
    queryLang: url.searchParams.get(LANGUAGE_QUERY_PARAM),
    cookieLang: cookies.get(LOCALE_COOKIE_NAME)?.value ?? null,
    acceptLanguage: request.headers.get('accept-language'),
  });
  if (resolution.source === 'query') {
    cookies.set(LOCALE_COOKIE_NAME, resolution.locale, {
      path: '/',
      maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
      sameSite: 'lax',
      httpOnly: false,
    });
  }
  return resolution;
};

// A shared cache may keep the page only when the language came from nothing the cache can't see per URL: Spanish by
// default or by header. Anything else (a cookie, or the Set-Cookie of `?lang`) is private
export const isSharedCacheable = ({ locale, source }: LocaleResolution): boolean =>
  locale === DEFAULT_LOCALE && (source === 'default' || source === 'accept-language');
