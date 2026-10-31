import { describe, expect, it } from 'vitest';
import { DARK_BRAND_INK, DEFAULT_BRAND_COLOR, LIGHT_BRAND_INK } from './constants';
import {
  buildDishHref,
  buildDishPageTitle,
  buildMenuDescription,
  buildMenuPageTitle,
  buildSectionId,
  canSwitchCurrency,
  canViewInAr,
  convertPrice,
  detectArPlatform,
  findDishBySlug,
  formatDishPrice,
  formatMenuMoney,
  getBrandInk,
  getBrandTextColor,
  getInitials,
  getOptionRuleLabel,
  getPriceVariants,
  getVisibleSections,
  hasViewerModel,
  resolveBrandColor,
} from './menu-view';
import type { PublicMenu } from './menu-view';
import { buildDish, buildMenu, buildSection } from './test-data/public-menu';

type MoneySettings = Pick<PublicMenu, 'currency' | 'exchangeRate' | 'supportedCurrencies'>;

const NIO_MAIN: MoneySettings = { currency: 'NIO', exchangeRate: 36.6, supportedCurrencies: ['NIO', 'USD'] };
// A USD menu: the rate is US$ per 1 C$ (main units per 1 secondary unit)
const USD_MAIN: MoneySettings = { currency: 'USD', exchangeRate: 0.025, supportedCurrencies: ['USD', 'NIO'] };
const NIO_ONLY: MoneySettings = { currency: 'NIO', exchangeRate: 36.6, supportedCurrencies: ['NIO'] };

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36';

describe('currency conversion and format', () => {
  it('converts a main-currency price to the secondary one (C$ → US$)', () => {
    expect(convertPrice(480, NIO_MAIN, 'USD')).toBeCloseTo(13.1148, 4);
    expect(formatDishPrice(480, NIO_MAIN, 'USD')).toBe('US$ 13.11');
  });

  it('converts the other way when the main currency is US$ (US$ → C$)', () => {
    expect(convertPrice(12, USD_MAIN, 'NIO')).toBeCloseTo(480, 6);
    expect(formatDishPrice(12, USD_MAIN, 'NIO')).toBe('C$ 480');
  });

  it('leaves the price as is in the main currency', () => {
    expect(convertPrice(480, NIO_MAIN, 'NIO')).toBe(480);
    expect(formatDishPrice(480, NIO_MAIN, 'NIO')).toBe('C$ 480');
  });

  it('never divides by a missing or zero rate', () => {
    expect(convertPrice(480, { currency: 'NIO', exchangeRate: 0 }, 'USD')).toBe(480);
  });

  it('rounds to cents and drops the decimals of whole amounts', () => {
    expect(formatMenuMoney(2.7322, 'USD')).toBe('US$ 2.73');
    expect(formatMenuMoney(0.125, 'USD')).toBe('US$ 0.13');
    expect(formatMenuMoney(9.999, 'USD')).toBe('US$ 10');
    expect(formatMenuMoney(366 / 36.6, 'USD')).toBe('US$ 10');
    expect(formatMenuMoney(13.1, 'USD')).toBe('US$ 13.10');
  });
});

describe('price variants (both currencies rendered by the server)', () => {
  it('renders one variant per currency when the diner can switch', () => {
    expect(getPriceVariants(480, NIO_MAIN, 'price')).toEqual([
      { displayCurrency: 'NIO', label: 'C$ 480' },
      { displayCurrency: 'USD', label: 'US$ 13.11' },
    ]);
  });

  it('renders the "≈" line in the other currency', () => {
    expect(getPriceVariants(480, NIO_MAIN, 'approximate')).toEqual([
      { displayCurrency: 'NIO', label: '≈ US$ 13.11' },
      { displayCurrency: 'USD', label: '≈ C$ 480' },
    ]);
  });

  it('keeps the extra-cost prefix', () => {
    expect(getPriceVariants(40, NIO_MAIN, 'price', '+ ').map(({ label }) => label)).toEqual(['+ C$ 40', '+ US$ 1.09']);
  });

  it('with a single currency: one always-visible price, no switch and no "≈" line', () => {
    expect(canSwitchCurrency(NIO_ONLY)).toBe(false);
    expect(getPriceVariants(480, NIO_ONLY, 'price')).toEqual([{ displayCurrency: null, label: 'C$ 480' }]);
    expect(getPriceVariants(480, NIO_ONLY, 'approximate')).toEqual([]);
  });

  it('allows the switch only with both currencies', () => {
    expect(canSwitchCurrency(NIO_MAIN)).toBe(true);
    expect(canSwitchCurrency({ supportedCurrencies: ['USD'], exchangeRate: 36.6 })).toBe(false);
  });

  it('without a usable rate: no switch and no converted price under the other symbol', () => {
    const withoutRate = { ...NIO_MAIN, exchangeRate: 0 };
    expect(canSwitchCurrency(withoutRate)).toBe(false);
    expect(getPriceVariants(480, withoutRate, 'price')).toEqual([{ displayCurrency: null, label: 'C$ 480' }]);
    expect(getPriceVariants(480, withoutRate, 'approximate')).toEqual([]);
  });
});

describe('brand color', () => {
  it('accepts only a #RRGGBB value, upper-cased', () => {
    expect(resolveBrandColor('#f2c94c')).toBe('#F2C94C');
    expect(resolveBrandColor(null)).toBe(DEFAULT_BRAND_COLOR);
    expect(resolveBrandColor('#FFF')).toBe(DEFAULT_BRAND_COLOR);
    expect(resolveBrandColor('red; background: url(x)')).toBe(DEFAULT_BRAND_COLOR);
  });

  it('uses white text on a dark brand and falls back to the ink on a light one', () => {
    expect(getBrandInk(DEFAULT_BRAND_COLOR)).toBe(LIGHT_BRAND_INK);
    expect(getBrandInk('#F2C94C')).toBe(DARK_BRAND_INK);
    expect(getBrandInk('#FFFFFF')).toBe(DARK_BRAND_INK);
  });

  it('keeps brand-colored small text only when it reaches AA on its soft tint', () => {
    expect(getBrandTextColor(DEFAULT_BRAND_COLOR)).toBe(DEFAULT_BRAND_COLOR);
    expect(getBrandTextColor('#F2C94C')).toBe(DARK_BRAND_INK);
    expect(getBrandTextColor('#A8E6CF')).toBe(DARK_BRAND_INK);
  });
});

describe('sections and dishes', () => {
  it('hides a category with no dishes and keeps the order of the rest', () => {
    const menu = buildMenu({
      categories: [
        buildSection({ slug: 'entradas' }),
        buildSection({ slug: 'vacia', dishes: [] }),
        buildSection({ slug: 'bebidas' }),
      ],
    });
    expect(getVisibleSections(menu).map(({ slug }) => slug)).toEqual(['entradas', 'bebidas']);
  });

  it('finds a deep-linked dish among the visible ones only', () => {
    const sections = [buildSection({ dishes: [buildDish({ slug: 'vigoron' }), buildDish({ slug: 'churrasco' })] })];
    expect(findDishBySlug(sections, 'churrasco')?.slug).toBe('churrasco');
    expect(findDishBySlug(sections, 'otro')).toBeNull();
    expect(findDishBySlug(sections, null)).toBeNull();
  });

  it('builds a shareable dish link with the slug encoded', () => {
    expect(buildDishHref('churrasco')).toBe('?plato=churrasco');
    expect(buildDishHref('a b&c')).toBe('?plato=a%20b%26c');
  });

  it('labels the option rules', () => {
    expect(getOptionRuleLabel({ minSelections: 1, maxSelections: 1 })).toBe('Elige 1');
    expect(getOptionRuleLabel({ minSelections: 1, maxSelections: 3 })).toBe('Elige 1 a 3');
    expect(getOptionRuleLabel({ minSelections: 0, maxSelections: 1 })).toBe('Opcional');
    expect(getOptionRuleLabel({ minSelections: 0, maxSelections: 2 })).toBe('Opcional · hasta 2');
  });
});

describe('initials (logo placeholder)', () => {
  it('takes the first letter, upper-cased, accents and ñ included', () => {
    expect(getInitials('La Casona')).toBe('L');
    expect(getInitials('  ñandú café')).toBe('Ñ');
    expect(getInitials('élite')).toBe('É');
  });

  it('is empty for a blank name', () => {
    expect(getInitials('   ')).toBe('');
  });
});

describe('page titles', () => {
  it('names the menu and a dish of it', () => {
    expect(buildMenuPageTitle('La Casona')).toBe('La Casona · Menú');
    expect(buildDishPageTitle('Churrasco', 'La Casona')).toBe('Churrasco · La Casona');
  });
});

describe('AR decision', () => {
  const fullModel = { modelGlbUrl: 'https://cdn/x.glb', modelUsdzUrl: 'https://cdn/x.usdz' };
  const glbOnly = { modelGlbUrl: 'https://cdn/x.glb', modelUsdzUrl: null };

  it('detects the platform from the user agent (iPadOS reports a Mac with touch)', () => {
    expect(detectArPlatform(IPHONE_UA, 5)).toBe('ios');
    expect(detectArPlatform(IPAD_DESKTOP_UA, 5)).toBe('ios');
    expect(detectArPlatform(IPAD_DESKTOP_UA, 0)).toBe('other');
    expect(detectArPlatform(ANDROID_UA, 5)).toBe('android');
    expect(detectArPlatform(DESKTOP_UA, 0)).toBe('other');
  });

  it('needs the .usdz on iOS (Quick Look) and the .glb on Android (Scene Viewer)', () => {
    expect(canViewInAr(fullModel, 'ios')).toBe(true);
    expect(canViewInAr(glbOnly, 'ios')).toBe(false);
    expect(canViewInAr(glbOnly, 'android')).toBe(true);
    expect(canViewInAr({ modelGlbUrl: null, modelUsdzUrl: null }, 'android')).toBe(false);
  });

  it('never offers AR on other platforms', () => {
    expect(canViewInAr(fullModel, 'other')).toBe(false);
  });

  it('shows the viewer only with a web model', () => {
    expect(hasViewerModel(glbOnly)).toBe(true);
    expect(hasViewerModel({ modelGlbUrl: null })).toBe(false);
  });
});

describe('page description and section anchors', () => {
  it('describes the menu with the same place the cover shows', () => {
    expect(buildMenuDescription({ name: 'La Casona', city: 'Granada', country: 'Nicaragua' })).toBe(
      'Menú de La Casona en Granada. Mira los platos y velos en 3D sobre tu mesa.',
    );
    expect(buildMenuDescription({ name: 'Café $& Co', city: null, country: null })).toBe(
      'Menú de Café $& Co. Mira los platos y velos en 3D sobre tu mesa.',
    );
  });

  it('prefixes section ids so a category slug never takes an id of the page', () => {
    expect(buildSectionId('fv-menu')).toBe('cat-fv-menu');
  });
});
