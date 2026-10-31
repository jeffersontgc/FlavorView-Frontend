import type { ActionError } from 'astro:actions';
import { readFormPost } from '@flavorview/auth/read-form-post';
import { NETWORK_ERROR_MESSAGE } from '@flavorview/utils/constans';
import type { FieldErrors, FormFailure } from '@flavorview/utils/form-errors';
import { RESTAURANT_ERROR_MESSAGES } from './restaurant-errors';

export type RestaurantActionResult = { ok: true } | FormFailure;

type ActionOutcome = { data?: RestaurantActionResult; error?: ActionError };

// What a rejected post leaves for the form that sent it
export type RestaurantFeedback<TForm extends string> = {
  form: TForm;
  errors: FieldErrors;
  alertMessage?: string;
  // The submitted body, so the form shows what was typed; null when it could not be read
  formData: FormData | null;
};

export type RestaurantOutcome<TForm extends string> =
  | { kind: 'redirect' }
  | { kind: 'feedback'; feedback: RestaurantFeedback<TForm> }
  | { kind: 'none' };

const GENERIC_ALERT = 'No se pudo completar la acción. Inténtalo de nuevo.';

// Only copy written by the panel reaches the page: framework errors (session, parsing) get a generic message
const SAFE_ALERTS = new Set<string>([...Object.values(RESTAURANT_ERROR_MESSAGES), NETWORK_ERROR_MESSAGE]);

const toSafeAlert = (error: ActionError): string => (SAFE_ALERTS.has(error.message) ? error.message : GENERIC_ALERT);

// Success redirects (post/redirect/get) so the flash shows; a rejection re-renders with the form's feedback
export const readRestaurantOutcome = async <TForm extends string>(
  request: Request,
  results: { form: TForm; result: ActionOutcome | undefined }[],
): Promise<RestaurantOutcome<TForm>> => {
  for (const { form, result } of results) {
    if (!result) continue;
    if (result.data?.ok) return { kind: 'redirect' };
    const formData = (await readFormPost(request)) ?? null;
    const failure = result.data && !result.data.ok ? result.data : undefined;
    const alertMessage =
      formData === null
        ? RESTAURANT_ERROR_MESSAGES.INVALID_REQUEST
        : (failure?.message ?? (result.error ? toSafeAlert(result.error) : undefined));
    return { kind: 'feedback', feedback: { form, errors: failure?.fieldErrors ?? {}, alertMessage, formData } };
  }
  return { kind: 'none' };
};

// A rejected form shows what was typed; otherwise the saved values
export const resolveFeedbackValues = <TForm extends string, TValues>(
  feedback: RestaurantFeedback<TForm> | undefined,
  forms: readonly TForm[],
  readValues: (formData: FormData) => TValues,
  savedValues: TValues,
): TValues => (feedback?.formData && forms.includes(feedback.form) ? readValues(feedback.formData) : savedValues);
