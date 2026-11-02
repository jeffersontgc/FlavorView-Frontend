import { CURRENCIES } from '@flavorview/utils/schemas/restaurant.schema';
import type { UpdateRestaurantInput } from '../../../graphql/generated/graphql';
import { readFormPost } from '@flavorview/auth/read-form-post';
import { readFormText } from '@flavorview/utils/form-errors';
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
  arDishesActive: boolean;
  arDishesLimit: string;
  owner: { firstName: string; lastName: string; email: string };
};

export type SavedRestaurant = { ok: true; uuid?: string | null };

export type OwnerFormInput = RestaurantFormValues['owner'] & { password: string };

type FormContext = { values: RestaurantFormValues; errors: FieldErrors; alertMessage?: string };

// Value the switch posts when it is on
export const AR_SWITCH_ON_VALUE = 'true';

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
  'arDishesActive',
  'arDishesLimit',
  'owner.firstName',
  'owner.lastName',
  'owner.email',
  OWNER_PASSWORD_FIELD,
] as const;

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
  arDishesActive: false,
  arDishesLimit: '0',
  owner: { firstName: '', lastName: '', email: '' },
};

export { readFormText };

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
  arDishesActive: formData.get('arDishesActive') === AR_SWITCH_ON_VALUE,
  arDishesLimit: readFormText(formData, 'arDishesLimit'),
  owner: {
    firstName: readFormText(formData, 'owner.firstName'),
    lastName: readFormText(formData, 'owner.lastName'),
    email: readFormText(formData, 'owner.email'),
  },
});

// null: the body of the post could not be parsed
export const readSubmittedValues = async (request: Request): Promise<RestaurantFormValues | null | undefined> => {
  const formData = await readFormPost(request);
  return formData ? readRestaurantFormValues(formData) : formData;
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
  currency: restaurant.config.currency,
  supportedCurrencies: restaurant.config.supportedCurrencies,
  exchangeRate: String(restaurant.config.exchangeRate),
  arDishesActive: restaurant.config.arDishesActive,
  arDishesLimit: String(restaurant.config.arDishesLimit),
  owner: { firstName: '', lastName: '', email: '' },
});

const emptyToUndefined = (value: string): string | undefined => (value.trim() === '' ? undefined : value);

const parseExchangeRate = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value.trim());

// An empty limit means none granted
const parseArDishesLimit = (value: string): number => (value.trim() === '' ? 0 : Number(value.trim()));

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
  arDishesActive: values.arDishesActive,
  arDishesLimit: parseArDishesLimit(values.arDishesLimit),
});

export const readOwnerInput = (formData: FormData): OwnerFormInput => ({
  firstName: readFormText(formData, 'owner.firstName'),
  lastName: readFormText(formData, 'owner.lastName'),
  email: readFormText(formData, 'owner.email'),
  password: readFormText(formData, OWNER_PASSWORD_FIELD),
});

// An optional field the user emptied is sent as null so it is cleared; the slug can only be changed, not cleared
export const toUpdateArgs = (data: UpdateRestaurantInput): UpdateRestaurantInput => ({
  ...data,
  logoUrl: data.logoUrl ?? null,
  coverImageUrl: data.coverImageUrl ?? null,
  address: data.address ?? null,
  city: data.city ?? null,
  country: data.country ?? null,
  phone: data.phone ?? null,
});

export const getFirstErrorField = (errors: FieldErrors): string | undefined =>
  FORM_FIELD_ORDER.find((field) => errors[field] !== undefined);

// A thrown ActionError (session lost, unexpected failure) has no fields: it is a generic alert
export const buildFormContext = (
  submitted: RestaurantFormValues | null | undefined,
  initial: RestaurantFormValues,
  result: { data?: SavedRestaurant | FormFailure; error?: unknown } | undefined,
): FormContext => {
  const failure = result?.data && !result.data.ok ? result.data : undefined;
  return {
    values: submitted ?? initial,
    errors: failure?.fieldErrors ?? {},
    alertMessage:
      submitted === null
        ? FORM_ERROR_MESSAGES.INVALID_REQUEST
        : (failure?.message ?? (result?.error ? FORM_ERROR_MESSAGES.SAVE_FAILED : undefined)),
  };
};
