import { actions, type ActionError } from 'astro:actions';
import { readFormPost } from '@flavorview/auth/read-form-post';
import { NETWORK_ERROR_MESSAGE } from '@flavorview/utils/constans';
import type { FieldErrors } from '@flavorview/utils/form-errors';
import { MENU_ERROR_MESSAGES } from './menu-errors';
import { MOVE_FAILED_MESSAGE, type StudioActionResult } from './studio-actions';
import { applyStudioPatch, buildStudioPath, type StudioUrlState } from './studio-url';

// `category` feedback shows over the studio; `dish` feedback inside the inspector, which covers the page on mobile
type FeedbackScope = 'category' | 'dish';

const STUDIO_ACTIONS = [
  { form: 'categoryCreate', scope: 'category', action: actions.categories.create },
  { form: 'categoryUpdate', scope: 'category', action: actions.categories.update },
  { form: 'categoryVisibility', scope: 'category', action: actions.categories.setVisibility },
  { form: 'categoryMove', scope: 'category', action: actions.categories.move },
  { form: 'categoryRemove', scope: 'category', action: actions.categories.remove },
  { form: 'dishCreate', scope: 'dish', action: actions.dishes.create },
  { form: 'dishUpdate', scope: 'dish', action: actions.dishes.update },
  { form: 'dishMove', scope: 'dish', action: actions.dishes.move },
  { form: 'dishRemove', scope: 'dish', action: actions.dishes.remove },
  { form: 'optionCreate', scope: 'dish', action: actions.dishOptions.create },
  { form: 'optionUpdate', scope: 'dish', action: actions.dishOptions.update },
  { form: 'optionMove', scope: 'dish', action: actions.dishOptions.move },
  { form: 'optionRemove', scope: 'dish', action: actions.dishOptions.remove },
  { form: 'itemCreate', scope: 'dish', action: actions.dishOptions.createItem },
  { form: 'itemUpdate', scope: 'dish', action: actions.dishOptions.updateItem },
  { form: 'itemMove', scope: 'dish', action: actions.dishOptions.moveItem },
  { form: 'itemRemove', scope: 'dish', action: actions.dishOptions.removeItem },
] as const;

export type StudioFormKey = (typeof STUDIO_ACTIONS)[number]['form'];

// What a rejected post leaves for the form that sent it
export type StudioFeedback = {
  form: StudioFormKey;
  scope: FeedbackScope;
  errors: FieldErrors;
  alertMessage?: string;
  // The submitted body, so the form shows what was typed; null when it could not be read
  formData: FormData | null;
};

export type StudioOutcome = { kind: 'redirect'; location: string } | { kind: 'feedback'; feedback: StudioFeedback } | { kind: 'none' };

type ActionOutcome = { data?: StudioActionResult; error?: ActionError };

type ActionResultReader = (action: (typeof STUDIO_ACTIONS)[number]['action']) => ActionOutcome | undefined;

const GENERIC_ALERT = 'No se pudo completar la acción. Inténtalo de nuevo.';

// Only copy written by the panel reaches the page: framework errors (session, parsing) get a generic message
const SAFE_ALERTS = new Set<string>([...Object.values(MENU_ERROR_MESSAGES), MOVE_FAILED_MESSAGE, NETWORK_ERROR_MESSAGE]);

const toSafeAlert = (error: ActionError): string => (SAFE_ALERTS.has(error.message) ? error.message : GENERIC_ALERT);

// Success redirects (post/redirect/get) to the next selection; a rejection re-renders with the form's feedback
export const readStudioOutcome = async (
  readActionResult: ActionResultReader,
  request: Request,
  state: StudioUrlState,
): Promise<StudioOutcome> => {
  for (const { form, scope, action } of STUDIO_ACTIONS) {
    const result = readActionResult(action);
    if (!result) continue;
    if (result.data?.ok) return { kind: 'redirect', location: buildStudioPath(applyStudioPatch(state, result.data.patch)) };
    const formData = (await readFormPost(request)) ?? null;
    const failure = result.data && !result.data.ok ? result.data : undefined;
    const alertMessage =
      formData === null ? MENU_ERROR_MESSAGES.INVALID_REQUEST : (failure?.message ?? (result.error ? toSafeAlert(result.error) : undefined));
    return { kind: 'feedback', feedback: { form, scope, errors: failure?.fieldErrors ?? {}, alertMessage, formData } };
  }
  return { kind: 'none' };
};
