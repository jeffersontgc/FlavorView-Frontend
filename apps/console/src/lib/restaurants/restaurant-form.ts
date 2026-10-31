import { CURRENCIES } from '@flavorview/utils/schemas/restaurant.schema';
import type { UpdateRestaurantInput } from '../../../graphql/generated/graphql';
import { FORM_ERROR_MESSAGES, type FieldErrors, type FormFailure } from '../form-errors';
import type { RestaurantDetail } from './restaurants-view';

export type RestaurantFormValues = {
  name: string;
  slug: string;
  logoUrl: string;
  coverImageUrl: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  currency: string;
  supportedCurrencies: string[];
  exchangeRate: string;
  owner: { firstName: string; lastName: string; email: string };
};

export type SavedRestaurant = { ok: true; uuid?: string | null };

export type OwnerFormInput = RestaurantFormValues['owner'] & { password: string };

type FormContext = { values: RestaurantFormValues; errors: FieldErrors; alertMessage?: string };

export const OWNER_PASSWORD_FIELD = 'owner.password';

export const CURRENCY_OPTIONS = CURRENCIES.map((currency) => ({ value: currency, label: currency }));

export const SUPPORTED_CURRENCIES_ERROR_ID = 'supportedCurrencies-error';

export const DEFAULT_CURRENCY = 'NIO';

// Visual order of the form: the first one with an error receives the focus
export const FORM_FIELD_ORDER = [
  'name',
  'slug',
  'logoUrl',
  'coverImageUrl',
  'address',
  'city',
  'country',
  'phone',
  'currency',
  'supportedCurrencies',
  'exchangeRate',
  'owner.firstName',
  'owner.lastName',
  'owner.email',
  OWNER_PASSWORD_FIELD,
] as const;

const FORM_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data'];

export const EMPTY_FORM_VALUES: RestaurantFormValues = {
  name: '',
  slug: '',
  logoUrl: '',
  coverImageUrl: '',
  address: '',
  city: '',
  country: '',
  phone: '',
  currency: DEFAULT_CURRENCY,
  supportedCurrencies: [...CURRENCIES],
  exchangeRate: '',
  owner: { firstName: '', lastName: '', email: '' },
};

export const readFormText = (formData: FormData, name: string): string => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

// Values come back as typed (never the password) so a rejected form keeps them
export const readRestaurantFormValues = (formData: FormData): RestaurantFormValues => ({
  name: readFormText(formData, 'name'),
  slug: readFormText(formData, 'slug'),
  logoUrl: readFormText(formData, 'logoUrl'),
  coverImageUrl: readFormText(formData, 'coverImageUrl'),
  address: readFormText(formData, 'address'),
  city: readFormText(formData, 'city'),
  country: readFormText(formData, 'country'),
  phone: readFormText(formData, 'phone'),
  currency: readFormText(formData, 'currency'),
  supportedCurrencies: formData.getAll('supportedCurrencies').filter((value) => typeof value === 'string'),
  exchangeRate: readFormText(formData, 'exchangeRate'),
  owner: {
    firstName: readFormText(formData, 'owner.firstName'),
    lastName: readFormText(formData, 'owner.lastName'),
    email: readFormText(formData, 'owner.email'),
  },
});

export const readSubmittedValues = async (request: Request): Promise<RestaurantFormValues | undefined> => {
  const isFormPost =
    request.method === 'POST' && FORM_CONTENT_TYPES.some((type) => request.headers.get('content-type')?.startsWith(type));
  return isFormPost ? readRestaurantFormValues(await request.formData()) : undefined;
};

export const toFormValues = (restaurant: RestaurantDetail): RestaurantFormValues => ({
  name: restaurant.name,
  slug: restaurant.slug,
  logoUrl: restaurant.logoUrl ?? '',
  coverImageUrl: restaurant.coverImageUrl ?? '',
  address: restaurant.address ?? '',
  city: restaurant.city ?? '',
  country: restaurant.country ?? '',
  phone: restaurant.phone ?? '',
  currency: restaurant.currency,
  supportedCurrencies: restaurant.supportedCurrencies,
  exchangeRate: String(restaurant.exchangeRate),
  owner: { firstName: '', lastName: '', email: '' },
});

const emptyToUndefined = (value: string): string | undefined => (value.trim() === '' ? undefined : value);

const parseExchangeRate = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value.trim());

// Raw candidate for the schemas: empty optional fields are absent, the rate is a number
export const buildRestaurantCandidate = (values: RestaurantFormValues) => ({
  name: values.name,
  slug: emptyToUndefined(values.slug),
  logoUrl: emptyToUndefined(values.logoUrl),
  coverImageUrl: emptyToUndefined(values.coverImageUrl),
  address: emptyToUndefined(values.address),
  city: emptyToUndefined(values.city),
  country: emptyToUndefined(values.country),
  phone: emptyToUndefined(values.phone),
  currency: values.currency,
  supportedCurrencies: values.supportedCurrencies,
  exchangeRate: parseExchangeRate(values.exchangeRate),
});

export const readOwnerInput = (formData: FormData): OwnerFormInput => ({
  firstName: readFormText(formData, 'owner.firstName'),
  lastName: readFormText(formData, 'owner.lastName'),
  email: readFormText(formData, 'owner.email'),
  password: readFormText(formData, OWNER_PASSWORD_FIELD),
});

// An optional field the user emptied is sent as null so it is cleared; the slug can only be changed, not cleared
export const toUpdateArgs = (
  data: Omit<UpdateRestaurantInput, 'isActive'>,
  isActive: boolean,
): UpdateRestaurantInput => ({
  ...data,
  logoUrl: data.logoUrl ?? null,
  coverImageUrl: data.coverImageUrl ?? null,
  address: data.address ?? null,
  city: data.city ?? null,
  country: data.country ?? null,
  phone: data.phone ?? null,
  isActive,
});

export const getFirstErrorField = (errors: FieldErrors): string | undefined =>
  FORM_FIELD_ORDER.find((field) => errors[field] !== undefined);

// A thrown ActionError (session lost, unexpected failure) has no fields: it is a generic alert
export const buildFormContext = (
  submitted: RestaurantFormValues | undefined,
  initial: RestaurantFormValues,
  result: { data?: SavedRestaurant | FormFailure; error?: unknown } | undefined,
): FormContext => {
  const failure = result?.data && !result.data.ok ? result.data : undefined;
  return {
    values: submitted ?? initial,
    errors: failure?.fieldErrors ?? {},
    alertMessage: failure?.message ?? (result?.error ? FORM_ERROR_MESSAGES.SAVE_FAILED : undefined),
  };
};
