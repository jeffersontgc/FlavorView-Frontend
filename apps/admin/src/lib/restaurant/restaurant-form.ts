import { readFormText } from '@flavorview/utils/form-errors';
import { CURRENCIES } from '@flavorview/utils/schemas/restaurant.schema';
import type { Currency, UpdateMyRestaurantInput } from '../../../graphql/generated/graphql';
import { CURRENCY_SYMBOLS } from '../format';
import { emptyToUndefined, parseNumberField } from '../menu/form-values';
import type { MyRestaurant } from './load-my-restaurant';

export type DetailsFormValues = {
  name: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  coverImageUrl: string;
  currency: string;
  supportedCurrencies: string[];
  exchangeRate: string;
};

export type BrandFormValues = { brandColor: string; logoUrl: string };

export type SlugFormValues = { slug: string };

const CURRENCY_NAMES: Record<Currency, string> = { NIO: 'Córdoba', USD: 'Dólar' };

export const CURRENCY_OPTIONS = CURRENCIES.map((currency) => ({
  value: currency,
  label: `${CURRENCY_NAMES[currency]} (${CURRENCY_SYMBOLS[currency]})`,
}));

// Visual order of the forms: the first one with an error receives the focus
export const DETAILS_FIELD_ORDER = [
  'name',
  'phone',
  'address',
  'city',
  'country',
  'coverImageUrl',
  'currency',
  'supportedCurrencies',
  'exchangeRate',
] as const;

export const BRAND_FIELD_ORDER = ['brandColor', 'logoUrl'] as const;

export const DETAILS_FIELD_IDS = {
  name: 'restaurant-name',
  phone: 'restaurant-phone',
  address: 'restaurant-address',
  city: 'restaurant-city',
  country: 'restaurant-country',
  coverImageUrl: 'restaurant-cover',
  currency: 'restaurant-currency',
  supportedCurrencies: 'restaurant-supported',
  exchangeRate: 'restaurant-rate',
  exchangeExample: 'restaurant-rate-example',
  slug: 'restaurant-slug',
} as const;

export const SUPPORTED_CURRENCIES_ERROR_ID = 'restaurant-supported-error';

export const readDetailsFormValues = (formData: FormData): DetailsFormValues => ({
  name: readFormText(formData, 'name'),
  phone: readFormText(formData, 'phone'),
  address: readFormText(formData, 'address'),
  city: readFormText(formData, 'city'),
  country: readFormText(formData, 'country'),
  coverImageUrl: readFormText(formData, 'coverImageUrl'),
  currency: readFormText(formData, 'currency'),
  supportedCurrencies: formData.getAll('supportedCurrencies').filter((value) => typeof value === 'string'),
  exchangeRate: readFormText(formData, 'exchangeRate'),
});

export const toDetailsFormValues = (restaurant: MyRestaurant): DetailsFormValues => ({
  name: restaurant.name,
  phone: restaurant.phone ?? '',
  address: restaurant.address ?? '',
  city: restaurant.city ?? '',
  country: restaurant.country ?? '',
  coverImageUrl: restaurant.coverImageUrl ?? '',
  currency: restaurant.config.currency,
  supportedCurrencies: restaurant.config.supportedCurrencies,
  exchangeRate: String(restaurant.config.exchangeRate),
});

// Raw candidate for the schema: empty optional fields are absent, the rate is a number
export const buildDetailsCandidate = (values: DetailsFormValues) => ({
  name: values.name,
  phone: emptyToUndefined(values.phone),
  address: emptyToUndefined(values.address),
  city: emptyToUndefined(values.city),
  country: emptyToUndefined(values.country),
  coverImageUrl: emptyToUndefined(values.coverImageUrl),
  currency: values.currency,
  supportedCurrencies: values.supportedCurrencies,
  exchangeRate: parseNumberField(values.exchangeRate),
});

// An optional field the owner emptied is sent as null so it is cleared
export const toDetailsUpdateArgs = (data: UpdateMyRestaurantInput): UpdateMyRestaurantInput => ({
  ...data,
  phone: data.phone ?? null,
  address: data.address ?? null,
  city: data.city ?? null,
  country: data.country ?? null,
  coverImageUrl: data.coverImageUrl ?? null,
});

export const readBrandFormValues = (formData: FormData): BrandFormValues => ({
  brandColor: readFormText(formData, 'brandColor'),
  logoUrl: readFormText(formData, 'logoUrl'),
});

export const toBrandFormValues = (restaurant: MyRestaurant): BrandFormValues => ({
  brandColor: restaurant.config.brandColor ?? '',
  logoUrl: restaurant.logoUrl ?? '',
});

export const buildBrandCandidate = (values: BrandFormValues) => ({
  brandColor: emptyToUndefined(values.brandColor),
  logoUrl: emptyToUndefined(values.logoUrl),
});

// An emptied color or logo is sent as null: the color falls back to the default and the QR goes without logo
export const toBrandUpdateArgs = (data: { brandColor?: string; logoUrl?: string }): UpdateMyRestaurantInput => ({
  brandColor: data.brandColor ?? null,
  logoUrl: data.logoUrl ?? null,
});

export const readSlugFormValues = (formData: FormData): SlugFormValues => ({ slug: readFormText(formData, 'slug') });

const SLUG_CHANGE_CONFIRMED_VALUE = 'true';

export type SlugChange = { hasChanged: boolean; isConfirmed: boolean };

// Changing the slug breaks the printed QR codes: a change needs the owner's explicit confirmation
// (the dialog, or the checkbox without JS). Keeping the same slug needs none. The comparison is against the
// slug saved on the server, never one the form posts
export const readSlugChange = (formData: FormData, validatedSlug: string, savedSlug: string): SlugChange => ({
  hasChanged: validatedSlug !== savedSlug,
  isConfirmed: readFormText(formData, 'confirmSlugChange') === SLUG_CHANGE_CONFIRMED_VALUE,
});
