import { createInstance, type i18n, type TFunction } from 'i18next';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import ru from '../../locales/ru.json';
import zh from '../../locales/zh.json';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './locales';

const RESOURCES = { es, en, zh, ru } as const;

const createLocaleInstance = (locale: Locale): i18n => {
  const instance = createInstance();
  // Resources are bundled, so `initAsync: false` makes init synchronous
  void instance.init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    resources: { [locale]: { translation: RESOURCES[locale] }, [DEFAULT_LOCALE]: { translation: RESOURCES[DEFAULT_LOCALE] } },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance;
};

// One instance per language, created once for the lifetime of the server
const instances = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, createLocaleInstance(locale)])) as Record<Locale, i18n>;

export const getTranslator = (locale: Locale): TFunction => instances[locale].t;
