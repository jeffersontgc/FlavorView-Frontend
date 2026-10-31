const CONFIRMED_FIELD = 'confirmSlugChange';

// Changing the slug breaks the QR codes already printed: the dialog asks before the form is sent.
// Without JS the form carries a checkbox that the server requires instead
const initSlugForm = (form: HTMLFormElement): void => {
  const input = form.querySelector<HTMLInputElement>('input[name="slug"]');
  const dialog = document.getElementById(form.dataset.confirmDialog ?? '');
  const dialogSlug = dialog?.querySelector<HTMLInputElement>('input[name="slug"]');
  if (!input || !(dialog instanceof HTMLDialogElement) || !dialogSlug) return;

  form.addEventListener('submit', (event) => {
    const isConfirmed = form.querySelector<HTMLInputElement>(`input[name="${CONFIRMED_FIELD}"]`)?.checked;
    if (isConfirmed || input.value.trim() === (form.dataset.savedSlug ?? '')) return;
    event.preventDefault();
    dialogSlug.value = input.value;
    dialog.showModal();
  });
};

export const initSlugConfirmations = (): void => {
  document.querySelectorAll<HTMLFormElement>('form[data-slug-form]').forEach(initSlugForm);
};
