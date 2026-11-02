import { actions } from 'astro:actions';
import { showFlashToast } from '../../flash-toast';
import { BACKGROUND_FIELD_NAME, buildMenuTemplateSavedMessage, MENU_TEMPLATE_FIELD_NAME } from '../menu-templates';
import { RESTAURANT_ERROR_MESSAGES } from '../restaurant-errors';

// "Diseño del menú": picking a template previews it, "Guardar diseño" saves it in the background. Without JS the
// radios post the form like the other cards of the page

// Below the `rail` breakpoint the preview is not on screen: it opens full screen when a template is tapped
const PHONE_QUERY = '(width < 53.75rem)';
const UNAUTHORIZED_CODE = 'UNAUTHORIZED';
const PREVIEW_DIALOG_LABEL = 'Vista previa del menú';

type MenuDesignElements = {
  form: HTMLFormElement;
  radios: HTMLInputElement[];
  saveButton: HTMLButtonElement;
  preview: HTMLElement;
  previewFrame: HTMLIFrameElement | null;
  previewClose: HTMLButtonElement | null;
  cleanStatus: HTMLElement;
  dirtyStatus: HTMLElement;
  errorBox: HTMLElement;
  errorText: HTMLElement;
  toastTemplate: HTMLTemplateElement | null;
};

const readElements = (card: HTMLElement): MenuDesignElements | null => {
  const form = card.querySelector<HTMLFormElement>('form[data-menu-design-form]');
  const saveButton = card.querySelector<HTMLButtonElement>('[data-menu-design-save]');
  const preview = card.querySelector<HTMLElement>('[data-menu-preview]');
  const cleanStatus = card.querySelector<HTMLElement>('[data-status-clean]');
  const dirtyStatus = card.querySelector<HTMLElement>('[data-status-dirty]');
  const errorBox = card.querySelector<HTMLElement>('[data-menu-design-error]');
  const errorText = card.querySelector<HTMLElement>('[data-menu-design-error-text]');
  if (!form || !saveButton || !preview || !cleanStatus || !dirtyStatus || !errorBox || !errorText) return null;
  return {
    form,
    radios: [...form.querySelectorAll<HTMLInputElement>(`input[name="${MENU_TEMPLATE_FIELD_NAME}"]`)],
    saveButton,
    preview,
    previewFrame: preview.querySelector('iframe'),
    previewClose: preview.querySelector('[data-menu-preview-close]'),
    cleanStatus,
    dirtyStatus,
    errorBox,
    errorText,
    toastTemplate: card.querySelector('template[data-menu-design-toast]'),
  };
};

const setText = (root: HTMLElement, selector: string, text: string): void => {
  root.querySelectorAll(selector).forEach((element) => (element.textContent = text));
};

const initMenuDesignCard = (card: HTMLElement): void => {
  const elements = readElements(card);
  if (!elements) return;
  const { form, radios, saveButton, preview, previewFrame, previewClose, cleanStatus, dirtyStatus, errorBox, errorText } =
    elements;
  const phoneQuery = window.matchMedia(PHONE_QUERY);
  let savedTemplate = card.dataset.savedTemplate ?? '';
  let isSaving = false;

  const findChecked = () => radios.find((radio) => radio.checked);
  const readLabel = (template: string) => radios.find((radio) => radio.value === template)?.dataset.label ?? template;

  const renderState = () => {
    const selected = findChecked();
    const isDirty = Boolean(selected) && selected?.value !== savedTemplate;
    saveButton.disabled = !isDirty || isSaving;
    cleanStatus.hidden = isDirty;
    dirtyStatus.hidden = !isDirty;
    setText(card, '[data-saved-label]', readLabel(savedTemplate));
    setText(card, '[data-selected-label]', selected?.dataset.label ?? '');
    radios.forEach((radio) => {
      const chip = radio.closest('label')?.querySelector<HTMLElement>('[data-in-use-chip]');
      if (chip) chip.hidden = radio.value !== savedTemplate;
    });
  };

  const showPreview = (radio: HTMLInputElement) => {
    const source = radio.dataset.previewSrc;
    if (previewFrame && source && previewFrame.src !== source) {
      previewFrame.src = source;
      previewFrame.title = `Vista previa del menú con el diseño ${radio.dataset.label ?? ''}`;
    }
  };

  const closeFullScreenPreview = () => {
    if (!preview.hasAttribute('data-open')) return;
    preview.removeAttribute('data-open');
    preview.removeAttribute('role');
    preview.removeAttribute('aria-modal');
    preview.removeAttribute('aria-label');
    findChecked()?.focus();
  };

  const openFullScreenPreview = () => {
    preview.setAttribute('data-open', '');
    preview.setAttribute('role', 'dialog');
    preview.setAttribute('aria-modal', 'true');
    preview.setAttribute('aria-label', PREVIEW_DIALOG_LABEL);
    // After the tap's own work: the label hands the focus to its radio right after this click
    window.setTimeout(() => previewClose?.focus());
  };

  const showError = (message: string) => {
    errorText.textContent = message;
    errorBox.hidden = false;
  };

  const save = async () => {
    const selected = findChecked();
    if (!selected || isSaving) return;
    isSaving = true;
    errorBox.hidden = true;
    saveButton.setAttribute('aria-busy', 'true');
    renderState();
    try {
      const formData = new FormData(form);
      formData.set(BACKGROUND_FIELD_NAME, '1');
      const { data, error } = await actions.restaurant.saveMenuTemplate(formData);
      if (error?.code === UNAUTHORIZED_CODE) {
        // The session ended: the reload goes through the login
        window.location.reload();
        return;
      }
      if (data?.ok) {
        savedTemplate = selected.value;
        if (elements.toastTemplate) showFlashToast(elements.toastTemplate, buildMenuTemplateSavedMessage(readLabel(savedTemplate)));
      } else {
        showError(data?.message ?? RESTAURANT_ERROR_MESSAGES.SAVE_FAILED);
      }
    } catch {
      showError(RESTAURANT_ERROR_MESSAGES.SAVE_FAILED);
    } finally {
      isSaving = false;
      saveButton.removeAttribute('aria-busy');
      renderState();
    }
  };

  form.addEventListener('change', (event) => {
    if (!(event.target instanceof HTMLInputElement) || event.target.name !== MENU_TEMPLATE_FIELD_NAME) return;
    errorBox.hidden = true;
    showPreview(event.target);
    renderState();
  });

  // Only a tap or click opens the full screen preview: arrow keys move through the radios without leaving the list
  form.addEventListener('click', (event) => {
    if (!phoneQuery.matches || event.detail === 0 || !(event.target instanceof Element)) return;
    if (event.target instanceof HTMLInputElement || !event.target.closest('[data-template-option]')) return;
    openFullScreenPreview();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void save();
  });

  previewClose?.addEventListener('click', closeFullScreenPreview);
  preview.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeFullScreenPreview();
  });
  phoneQuery.addEventListener('change', closeFullScreenPreview);

  renderState();
};

export const initMenuDesignCards = (): void => {
  document.querySelectorAll<HTMLElement>('[data-menu-design]').forEach(initMenuDesignCard);
};
