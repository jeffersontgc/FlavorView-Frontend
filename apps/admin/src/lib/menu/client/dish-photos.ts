import { MENU_LIMITS } from '@flavorview/utils/schemas/menu-fields';
import { buildPhotoActionLabels, buildPhotoCount, buildPhotoLabel, buildPhotoLinkLabel } from '../dish-photos-copy';

// Fired on the gallery when rows move or are removed, so the preview reads the main photo again
export const DISH_PHOTOS_CHANGED_EVENT = 'dish-photos:changed';

type PhotoRow = {
  row: HTMLLIElement;
  url: HTMLInputElement;
  main: HTMLInputElement;
  label: HTMLElement | null;
  linkLabel: HTMLLabelElement | null;
  // The upload dropzone of the row (opens the photo picker)
  pick: HTMLButtonElement | null;
  up: HTMLButtonElement;
  down: HTMLButtonElement;
  remove: HTMLButtonElement;
};

const readRow = (row: HTMLLIElement): PhotoRow | undefined => {
  const url = row.querySelector<HTMLInputElement>('input[data-photo-url]');
  const main = row.querySelector<HTMLInputElement>('input[data-photo-main]');
  const up = row.querySelector<HTMLButtonElement>('[data-photo-up]');
  const down = row.querySelector<HTMLButtonElement>('[data-photo-down]');
  const remove = row.querySelector<HTMLButtonElement>('[data-photo-remove]');
  if (!url || !main || !up || !down || !remove) return undefined;
  return {
    row,
    url,
    main,
    up,
    down,
    remove,
    label: row.querySelector<HTMLElement>('[data-upload-label]'),
    linkLabel: row.querySelector<HTMLLabelElement>(`label[for="${url.id}"]`),
    pick: row.querySelector<HTMLButtonElement>('button[data-upload-pick]'),
  };
};

const isFilled = (photoRow: PhotoRow): boolean => photoRow.url.value.trim() !== '';

/**
 * The main photo shown by the preview: the checked row if it has a URL, else the first photo (the same
 * rule the form uses on submit)
 */
export const readMainPhotoUrl = (gallery: HTMLElement): string => {
  const urls = [...gallery.querySelectorAll<HTMLLIElement>('li[data-photo-row]')]
    .map(readRow)
    .filter((photoRow): photoRow is PhotoRow => photoRow !== undefined);
  const main = urls.find((photoRow) => photoRow.main.checked && isFilled(photoRow)) ?? urls.find(isFilled);
  return main?.url.value.trim() ?? '';
};

const notifyValueChanged = (input: HTMLInputElement): void => {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

const initGallery = (gallery: HTMLElement): void => {
  const list = gallery.querySelector<HTMLOListElement>('[data-photo-list]');
  const addButton = gallery.querySelector<HTMLButtonElement>('[data-photo-add]');
  const counter = gallery.querySelector<HTMLElement>('[data-photo-count]');
  if (!list || !addButton || !counter) return;

  const getRows = (): PhotoRow[] =>
    [...list.querySelectorAll<HTMLLIElement>(':scope > li[data-photo-row]')]
      .map(readRow)
      .filter((photoRow): photoRow is PhotoRow => photoRow !== undefined);
  const getVisibleRows = (): PhotoRow[] => getRows().filter(({ row }) => !row.hidden);

  const ensureOneMain = (): void => {
    const visibleRows = getVisibleRows();
    if (visibleRows.some(({ main }) => main.checked)) return;
    const fallback = visibleRows.find(isFilled) ?? visibleRows[0];
    if (fallback) fallback.main.checked = true;
  };

  // Numbers, labels and which buttons apply follow the visible order
  const refresh = (): void => {
    const visibleRows = getVisibleRows();
    visibleRows.forEach((photoRow, index) => {
      const position = index + 1;
      const labels = buildPhotoActionLabels(position);
      if (photoRow.label) photoRow.label.textContent = buildPhotoLabel(position);
      if (photoRow.linkLabel) photoRow.linkLabel.textContent = buildPhotoLinkLabel(position);
      photoRow.main.setAttribute('aria-label', labels.main);
      photoRow.up.setAttribute('aria-label', labels.up);
      photoRow.down.setAttribute('aria-label', labels.down);
      photoRow.remove.setAttribute('aria-label', labels.remove);
      photoRow.up.disabled = index === 0;
      photoRow.down.disabled = index === visibleRows.length - 1;
    });
    addButton.hidden = visibleRows.length >= MENU_LIMITS.PHOTOS_PER_DISH;
    counter.textContent = buildPhotoCount(getRows().filter(isFilled).length);
    gallery.dispatchEvent(new CustomEvent(DISH_PHOTOS_CHANGED_EVENT, { bubbles: true }));
  };

  const hideRow = (photoRow: PhotoRow): void => {
    photoRow.row.hidden = true;
    list.append(photoRow.row);
  };

  const handleAdd = (): void => {
    const next = getRows().find(({ row }) => row.hidden);
    if (!next) return;
    const lastVisible = getVisibleRows().at(-1);
    if (lastVisible) lastVisible.row.after(next.row);
    next.row.hidden = false;
    refresh();
    // Straight to the photo picker (still inside the click, so the browser allows it)
    if (next.pick) next.pick.click();
    else next.url.focus();
  };

  // The main photo removed: the photo that took its place (or the one before, at the end) becomes main
  const handleRemove = (photoRow: PhotoRow): void => {
    const visibleBefore = getVisibleRows();
    const position = visibleBefore.findIndex(({ row }) => row === photoRow.row);
    const wasMain = photoRow.main.checked;
    photoRow.url.value = '';
    photoRow.main.checked = false;
    notifyValueChanged(photoRow.url);
    const remaining = visibleBefore.filter(({ row }) => row !== photoRow.row);
    if (remaining.length === 0) {
      photoRow.main.checked = true;
      refresh();
      (photoRow.pick ?? photoRow.url).focus();
      return;
    }
    hideRow(photoRow);
    const neighbour = remaining[Math.min(position, remaining.length - 1)];
    if (wasMain && neighbour) neighbour.main.checked = true;
    ensureOneMain();
    refresh();
    neighbour?.remove.focus();
  };

  const handleMove = (photoRow: PhotoRow, direction: 'up' | 'down'): void => {
    const visibleRows = getVisibleRows();
    const position = visibleRows.findIndex(({ row }) => row === photoRow.row);
    const target = visibleRows[position + (direction === 'up' ? -1 : 1)];
    if (!target) return;
    if (direction === 'up') target.row.before(photoRow.row);
    else target.row.after(photoRow.row);
    refresh();
    const button = direction === 'up' ? photoRow.up : photoRow.down;
    (button.disabled ? (direction === 'up' ? photoRow.down : photoRow.up) : button).focus();
  };

  list.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    const photoRow = getRows().find(({ row }) => button && row.contains(button));
    if (!button || !photoRow) return;
    if (button.hasAttribute('data-photo-remove')) handleRemove(photoRow);
    else if (button.hasAttribute('data-photo-up')) handleMove(photoRow, 'up');
    else if (button.hasAttribute('data-photo-down')) handleMove(photoRow, 'down');
  });
  list.addEventListener('input', () => {
    counter.textContent = buildPhotoCount(getRows().filter(isFilled).length);
  });
  addButton.addEventListener('click', handleAdd);

  // With JS only the photos (at least one row) show; empty slots wait behind "Agregar foto"
  const rows = getRows();
  rows.filter((photoRow) => !isFilled(photoRow)).forEach(hideRow);
  if (getVisibleRows().length === 0 && rows[0]) rows[0].row.hidden = false;
  rows.forEach((photoRow) => {
    const tools = photoRow.row.querySelector<HTMLElement>('[data-photo-tools]');
    if (tools) tools.hidden = false;
  });
  ensureOneMain();
  refresh();
};

export const initDishPhotos = (): void => {
  document.querySelectorAll<HTMLElement>('[data-dish-photos]').forEach(initGallery);
};
