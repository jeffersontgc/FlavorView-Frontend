import { describe, expect, it } from 'vitest';
import { LOCALE_VARY, PRIVATE_CACHE_CONTROL, SHARED_CACHE_CONTROL } from '../menu/constants';
import { isSharedCacheable, resolveLocale, resolveLocaleWithSource } from './resolve-locale';

describe('resolveLocale', () => {
  it('prefers ?lang over the cookie and Accept-Language', () => {
    expect(resolveLocale({ queryLang: 'ru', cookieLang: 'en', acceptLanguage: 'zh' })).toBe('ru');
  });

  it('prefers the cookie over Accept-Language', () => {
    expect(resolveLocale({ queryLang: null, cookieLang: 'en', acceptLanguage: 'zh-CN' })).toBe('en');
  });

  it('reads the primary subtag of Accept-Language', () => {
    expect(resolveLocale({ queryLang: null, cookieLang: null, acceptLanguage: 'zh-CN,zh;q=0.9' })).toBe('zh');
  });

  it('falls back to Spanish for an unsupported language', () => {
    expect(resolveLocale({ queryLang: null, cookieLang: null, acceptLanguage: 'fr' })).toBe('es');
    expect(resolveLocale({ queryLang: 'xx', cookieLang: 'yy', acceptLanguage: null })).toBe('es');
  });

  it('orders Accept-Language by quality and ignores q=0', () => {
    expect(resolveLocale({ queryLang: null, cookieLang: null, acceptLanguage: 'fr,en;q=0.5,ru;q=0.8' })).toBe('ru');
    expect(resolveLocale({ queryLang: null, cookieLang: null, acceptLanguage: 'en;q=0,ru;q=0.1' })).toBe('ru');
  });
});

describe('cache policy of the public menu', () => {
  const resolve = (queryLang: string | null, cookieLang: string | null, acceptLanguage: string | null) =>
    resolveLocaleWithSource({ queryLang, cookieLang, acceptLanguage });

  it('is shared only for Spanish that came from nothing or from the header', () => {
    expect(isSharedCacheable(resolve(null, null, null))).toBe(true);
    expect(isSharedCacheable(resolve(null, null, 'es-NI'))).toBe(true);
  });

  it('is private for another language, for ?lang and for a cookie', () => {
    expect(isSharedCacheable(resolve(null, null, 'en'))).toBe(false);
    expect(isSharedCacheable(resolve('es', null, null))).toBe(false);
    expect(isSharedCacheable(resolve(null, 'es', null))).toBe(false);
    expect(isSharedCacheable(resolve(null, 'ru', null))).toBe(false);
  });

  it('keeps the cache values distinct and varies on language and cookie', () => {
    expect(SHARED_CACHE_CONTROL).toContain('public');
    expect(PRIVATE_CACHE_CONTROL).toContain('private');
    expect(LOCALE_VARY).toContain('Accept-Language');
    expect(LOCALE_VARY).toContain('Cookie');
  });
});
