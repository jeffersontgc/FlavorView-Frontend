import type { Currency } from '../../../graphql/generated/graphql';
import { pluralize } from '../format';
import type { DishDetail, DishDetailResult, StudioCategory, StudioDish } from './load-studio';
import { formatPrice } from './money';
import { buildStudioPath, type StudioUrlState } from './studio-url';

export const STUDIO_MESSAGES = {
  NO_CATEGORIES_TITLE: 'Empieza por tus categorías',
  NO_CATEGORIES_YET: 'Aún no tienes categorías.',
  NO_CATEGORIES_MESSAGE: 'Agrupa tus platos como en tu carta: Entradas, Platos fuertes, Bebidas…',
  EMPTY_CATEGORY_TITLE: 'Esta categoría aún no tiene platos',
  EMPTY_CATEGORY_ACTION: 'Crear el primer plato',
  INSPECTOR_EMPTY_TITLE: 'Elige un plato',
  DISH_NOT_FOUND: 'Este plato ya no existe. Puede que lo hayan eliminado.',
  NEED_CATEGORY: 'Crea una categoría antes de agregar platos.',
  HIDDEN_CATEGORY: 'Oculta',
  NEW_DISH: 'Nuevo plato',
} as const;

export const buildEmptyCategoryMessage = (isArEnabled: boolean): string =>
  isArEnabled
    ? 'Agrega el primero con su foto, su precio y, si quieres, su modelo 3D.'
    : 'Agrega el primero con su foto y su precio.';

export const buildInspectorEmptyMessage = (isArEnabled: boolean): string =>
  isArEnabled
    ? 'Aquí editas su precio, sus fotos, su modelo 3D y sus opciones.'
    : 'Aquí editas su precio, sus fotos y sus opciones.';

export type CategoryView = {
  uuid: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  isActive: boolean;
  dishesCount: number;
  href: string;
  isSelected: boolean;
};

export type DishCardView = {
  uuid: string;
  name: string;
  priceLabel: string;
  optionsLabel: string;
  imageUrl?: string | null;
  hasModel: boolean;
  isAvailable: boolean;
  href: string;
  isSelected: boolean;
};

export type InspectorState =
  | { kind: 'closed' }
  | { kind: 'new'; categoryUuid: string }
  | { kind: 'edit'; dish: DishDetail }
  | { kind: 'missing' }
  | { kind: 'error'; errorMessage: string };

// One pass over the whole menu: no query per category
export const countDishesByCategory = (dishes: readonly StudioDish[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const dish of dishes) {
    const categoryUuid = dish.category?.uuid;
    if (categoryUuid) counts.set(categoryUuid, (counts.get(categoryUuid) ?? 0) + 1);
  }
  return counts;
};

// The URL wins; then the category of the dish being edited; then the first one
export const resolveSelectedCategoryUuid = (
  state: StudioUrlState,
  categories: readonly StudioCategory[],
  dish?: DishDetail,
): string | undefined => {
  const exists = (uuid?: string | null) => Boolean(uuid && categories.some((category) => category.uuid === uuid));
  if (exists(state.categoryUuid)) return state.categoryUuid;
  if (exists(dish?.category?.uuid)) return dish?.category?.uuid;
  return categories[0]?.uuid;
};

export const buildCategoryViews = (
  categories: readonly StudioCategory[],
  counts: Map<string, number>,
  selectedUuid: string | undefined,
): CategoryView[] =>
  categories.map((category) => ({
    uuid: category.uuid,
    name: category.name,
    description: category.description,
    icon: category.icon,
    isActive: category.isActive,
    dishesCount: counts.get(category.uuid) ?? 0,
    href: buildStudioPath({ categoryUuid: category.uuid }),
    isSelected: category.uuid === selectedUuid,
  }));

export const describeOptionsCount = (count: number): string =>
  count === 0 ? 'Sin opciones' : pluralize(count, 'opción', 'opciones');

export const describeDishesCount = (count: number): string => pluralize(count, 'plato', 'platos');

export const buildDishCards = (
  dishes: readonly StudioDish[],
  categoryUuid: string,
  currency: Currency,
  selectedDishUuid: string | undefined,
  isArEnabled: boolean,
): DishCardView[] =>
  dishes
    .filter((dish) => dish.category?.uuid === categoryUuid)
    .map((dish) => ({
      uuid: dish.uuid,
      name: dish.name,
      priceLabel: formatPrice(dish.price, currency),
      optionsLabel: describeOptionsCount(dish.options?.length ?? 0),
      imageUrl: dish.imageUrl,
      hasModel: isArEnabled && Boolean(dish.modelGlbUrl),
      isAvailable: dish.isAvailable,
      href: buildStudioPath({ categoryUuid, dishUuid: dish.uuid }),
      isSelected: dish.uuid === selectedDishUuid,
    }));

export const resolveInspectorState = (
  state: StudioUrlState,
  detail: DishDetailResult,
  selectedCategoryUuid: string | undefined,
): InspectorState => {
  if (detail.kind === 'found') return { kind: 'edit', dish: detail.dish };
  if (detail.kind === 'not-found') return { kind: 'missing' };
  if (detail.kind === 'error') return { kind: 'error', errorMessage: detail.errorMessage };
  if (state.isNewDish && selectedCategoryUuid) return { kind: 'new', categoryUuid: selectedCategoryUuid };
  return { kind: 'closed' };
};

export const buildRemoveCategoryMessage = (name: string, dishesCount: number): string => {
  if (dishesCount === 0) return `Se eliminará ${name} de tu menú. No tiene platos.`;
  if (dishesCount === 1) return `Se eliminará ${name} y su plato dejará de verse en el menú.`;
  return `Se eliminará ${name} y sus ${dishesCount} platos dejarán de verse en el menú.`;
};

export const buildRemoveDishMessage = (name: string): string =>
  `${name} dejará de verse en tu menú, con sus opciones. No se puede deshacer.`;

export const buildRemoveOptionMessage = (name: string): string =>
  `Se eliminará el grupo ${name} con todas sus opciones.`;

export const buildCategorySelectOptions = (categories: readonly StudioCategory[]) =>
  categories.map((category) => ({
    value: category.uuid,
    label: category.isActive ? category.name : `${category.name} (${STUDIO_MESSAGES.HIDDEN_CATEGORY.toLowerCase()})`,
  }));
