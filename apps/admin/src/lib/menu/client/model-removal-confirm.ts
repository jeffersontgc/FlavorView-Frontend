import { DISH_FIELD_IDS, DISH_HIDDEN_FIELDS, MODEL_REMOVAL_CONFIRMED_VALUE } from '../dish-form';

const readInputValue = (form: HTMLFormElement, id: string): string =>
  form.querySelector<HTMLInputElement>(`#${id}`)?.value.trim() ?? '';

const isConfirmed = (form: HTMLFormElement): boolean =>
  form.querySelector<HTMLInputElement>(`input[name="${DISH_HIDDEN_FIELDS.confirmModelRemoval}"]`)?.value ===
  MODEL_REMOVAL_CONFIRMED_VALUE;

const markConfirmed = (form: HTMLFormElement): void => {
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = DISH_HIDDEN_FIELDS.confirmModelRemoval;
  input.value = MODEL_REMOVAL_CONFIRMED_VALUE;
  form.append(input);
};

// Emptying both model fields of a dish that has a model frees its 3D slot: the dialog asks first.
// Without JS the form carries a checkbox that the server requires instead
const initDishForm = (form: HTMLFormElement): void => {
  const dialog = document.getElementById(form.dataset.modelRemovalDialog ?? '');
  const dialogForm = dialog?.querySelector('form');
  if (!(dialog instanceof HTMLDialogElement) || !dialogForm) return;

  form.addEventListener('submit', (event) => {
    const isRemoving = !readInputValue(form, DISH_FIELD_IDS.modelGlbUrl) && !readInputValue(form, DISH_FIELD_IDS.modelUsdzUrl);
    if (!isRemoving || isConfirmed(form)) return;
    event.preventDefault();
    dialog.showModal();
  });

  dialogForm.addEventListener('submit', (event) => {
    event.preventDefault();
    dialog.close();
    markConfirmed(form);
    form.requestSubmit();
  });
};

export const initModelRemovalConfirmations = (): void => {
  document.querySelectorAll<HTMLFormElement>('form[data-dish-form][data-model-removal-dialog]').forEach(initDishForm);
};
