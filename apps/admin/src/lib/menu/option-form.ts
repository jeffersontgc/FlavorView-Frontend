import { readFormText } from '@flavorview/utils/form-errors';
import type { DishOptionDetail, DishOptionItemDetail } from './load-studio';
import { parseNumberField, readSwitch } from './form-values';
import { toMoneyInputValue } from './money';

export type OptionFormValues = { name: string; isRequired: boolean; minSelections: string; maxSelections: string };

export type OptionItemFormValues = { name: string; additionalPrice: string };

// Groups of one dish share this <details name>: opening one closes the others (one expanded at a time)
export const OPTIONS_ACCORDION_NAME = 'dish-options';

export const OPTION_FIELD_ORDER = ['name', 'isRequired', 'minSelections', 'maxSelections'] as const;

export const OPTION_ITEM_FIELD_ORDER = ['name', 'additionalPrice'] as const;

// A new group starts as the most common case: optional, pick one
export const EMPTY_OPTION_VALUES: OptionFormValues = { name: '', isRequired: false, minSelections: '1', maxSelections: '1' };

export const EMPTY_OPTION_ITEM_VALUES: OptionItemFormValues = { name: '', additionalPrice: '' };

const NO_SELECTIONS = 0;
const FREE = 0;
// What the minimum field shows for an optional group, ready for the moment it becomes required
const DEFAULT_REQUIRED_MIN = 1;

export const readOptionFormValues = (formData: FormData): OptionFormValues => ({
  name: readFormText(formData, 'name'),
  isRequired: readSwitch(formData, 'isRequired'),
  minSelections: readFormText(formData, 'minSelections'),
  maxSelections: readFormText(formData, 'maxSelections'),
});

export const toOptionFormValues = (option: DishOptionDetail): OptionFormValues => ({
  name: option.name,
  isRequired: option.isRequired,
  minSelections: String(option.isRequired ? option.minSelections : DEFAULT_REQUIRED_MIN),
  maxSelections: String(option.maxSelections),
});

// The minimum only shows (and only counts) for a required group: an optional one always asks for 0
export const buildOptionCandidate = (values: OptionFormValues) => ({
  name: values.name,
  isRequired: values.isRequired,
  minSelections: values.isRequired ? parseNumberField(values.minSelections) : NO_SELECTIONS,
  maxSelections: parseNumberField(values.maxSelections),
});

export const readOptionItemFormValues = (formData: FormData): OptionItemFormValues => ({
  name: readFormText(formData, 'name'),
  additionalPrice: readFormText(formData, 'additionalPrice'),
});

export const toOptionItemFormValues = (item: DishOptionItemDetail): OptionItemFormValues => ({
  name: item.name,
  additionalPrice: toMoneyInputValue(item.additionalPrice),
});

// An empty extra cost means the choice is free
export const buildOptionItemCandidate = (values: OptionItemFormValues) => ({
  name: values.name,
  additionalPrice: parseNumberField(values.additionalPrice) ?? FREE,
});

// "Obligatoria · elige 1", "Opcional · hasta 2": the rule as the owner reads it
export const describeSelectionRule = ({ isRequired, minSelections, maxSelections }: DishOptionDetail): string => {
  if (!isRequired) return maxSelections === 1 ? 'Opcional · elige 1' : `Opcional · hasta ${maxSelections}`;
  if (minSelections === maxSelections) return `Obligatoria · elige ${minSelections}`;
  return `Obligatoria · de ${minSelections} a ${maxSelections}`;
};
