import { readFormText, type FieldErrors } from '@flavorview/utils/form-errors';
import type { StudioFeedback, StudioFormKey } from './studio-outcome';

export type FormFeedback = { errors: FieldErrors; alertMessage?: string; formData: FormData | null };

// Forms that show their own alert; any other rejected action (move, hide, remove) is announced over its area
const FORMS_WITH_OWN_ALERT = new Set<StudioFormKey>([
  'categoryCreate',
  'categoryUpdate',
  'dishCreate',
  'dishUpdate',
  'optionCreate',
  'optionUpdate',
  'itemCreate',
  'itemUpdate',
]);

const NO_ERRORS: FieldErrors = {};

// The feedback of one form: same action and, for repeated forms, the same target (the option, the item…)
export const pickFeedback = (
  feedback: StudioFeedback | undefined,
  form: StudioFormKey,
  target?: { field: string; uuid: string },
): FormFeedback | undefined => {
  if (!feedback || feedback.form !== form) return undefined;
  if (target && feedback.formData && readFormText(feedback.formData, target.field) !== target.uuid) return undefined;
  return feedback;
};

// A rejected form shows what was typed; otherwise the saved values
export const resolveFormValues = <TValues>(
  picked: FormFeedback | undefined,
  readValues: (formData: FormData) => TValues,
  savedValues: TValues,
): TValues => (picked?.formData ? readValues(picked.formData) : savedValues);

export const getFormErrors = (picked: FormFeedback | undefined): FieldErrors => picked?.errors ?? NO_ERRORS;

// The field that names the option group each rejected form belongs to
const OPTION_TARGET_FIELDS: Partial<Record<StudioFormKey, string>> = {
  optionUpdate: 'uuid',
  optionMove: 'uuid',
  itemCreate: 'optionUuid',
  itemUpdate: 'optionUuid',
  itemMove: 'optionUuid',
  itemRemove: 'optionUuid',
};

// A rejected form of a group keeps that group expanded; otherwise the URL decides
export const resolveOpenOptionUuid = (feedback: StudioFeedback | undefined, urlOptionUuid?: string): string | undefined => {
  const field = feedback ? OPTION_TARGET_FIELDS[feedback.form] : undefined;
  if (!field || !feedback?.formData) return urlOptionUuid;
  return readFormText(feedback.formData, field) || urlOptionUuid;
};

export const getAreaAlert =(feedback: StudioFeedback | undefined, scope: StudioFeedback['scope']): string | undefined =>
  feedback && feedback.scope === scope && !FORMS_WITH_OWN_ALERT.has(feedback.form) ? feedback.alertMessage : undefined;
