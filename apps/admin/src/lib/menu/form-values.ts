// Empty optional text is absent for the schemas (and cleared with null on update)
export const emptyToUndefined = (value: string): string | undefined => (value.trim() === '' ? undefined : value);

// An empty number field is absent, so the schema answers "required" instead of reading it as 0
export const parseNumberField = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value.trim());

// Switches post their value only when on
export const SWITCH_ON_VALUE = 'true';

export const readSwitch = (formData: FormData, name: string): boolean => formData.get(name) === SWITCH_ON_VALUE;
