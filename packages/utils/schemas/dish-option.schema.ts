import { z } from 'astro/zod';
import { MENU_LIMITS, MENU_SCHEMA_MESSAGES, moneySchema, requiredName } from './menu-fields';

const MESSAGES = MENU_SCHEMA_MESSAGES;

const selectionsCount = () =>
  z
    .number({ error: MESSAGES.SELECTIONS_INVALID })
    .int({ error: MESSAGES.SELECTIONS_INVALID })
    .min(0, { error: MESSAGES.SELECTIONS_NEGATIVE })
    .max(MENU_LIMITS.SELECTIONS_MAX, { error: MESSAGES.SELECTIONS_TOO_HIGH });

type SelectionRules = { isRequired: boolean; minSelections: number; maxSelections: number };

// The API rules (web-be/src/dishes/utils/selection-rules.ts): "required" and "at least one choice"
// mean the same thing, and the minimum never exceeds the maximum
const checkSelectionRules = (rules: SelectionRules, context: z.RefinementCtx): void => {
  const { isRequired, minSelections, maxSelections } = rules;
  if (maxSelections < 1) {
    context.addIssue({ code: 'custom', path: ['maxSelections'], message: MESSAGES.MAX_BELOW_ONE });
  }
  if (minSelections > maxSelections) {
    context.addIssue({ code: 'custom', path: ['minSelections'], message: MESSAGES.MIN_ABOVE_MAX });
  }
  if (isRequired && minSelections < 1) {
    context.addIssue({ code: 'custom', path: ['minSelections'], message: MESSAGES.REQUIRED_WITHOUT_MIN });
  }
  if (!isRequired && minSelections > 0) {
    context.addIssue({ code: 'custom', path: ['minSelections'], message: MESSAGES.MIN_WITHOUT_REQUIRED });
  }
};

// Mirrors CreateDishOptionInput / UpdateDishOptionInput without the nested items
export const dishOptionSchema = z
  .object({
    name: requiredName(),
    isRequired: z.boolean(),
    minSelections: selectionsCount(),
    maxSelections: selectionsCount(),
  })
  .superRefine(checkSelectionRules);

// Mirrors CreateDishOptionItemInput / UpdateDishOptionItemInput
export const dishOptionItemSchema = z.object({
  name: requiredName(),
  additionalPrice: moneySchema(),
});

export type DishOptionData = z.output<typeof dishOptionSchema>;
export type DishOptionItemData = z.output<typeof dishOptionItemSchema>;
