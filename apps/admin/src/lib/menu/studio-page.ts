import type { DishDetailResult, StudioData } from './load-studio';
import { isArEnabled } from '../restaurant/ar-enabled';
import { getMoveAvailability } from './reorder';
import { getAreaAlert, resolveOpenOptionUuid } from './studio-feedback';
import type { StudioFeedback } from './studio-outcome';
import { buildStudioPath, type StudioUrlState } from './studio-url';
import {
  buildCategorySelectOptions,
  buildCategoryViews,
  buildDishCards,
  countDishesByCategory,
  resolveInspectorState,
  resolveSelectedCategoryUuid,
} from './studio-view';

// Everything the studio page renders, derived from the loaded menu, the URL and the last rejected form
export const buildStudioPage = (
  data: StudioData,
  state: StudioUrlState,
  detail: DishDetailResult,
  feedback: StudioFeedback | undefined,
) => {
  const dish = detail.kind === 'found' ? detail.dish : undefined;
  const selectedCategoryUuid = resolveSelectedCategoryUuid(state, data.categories, dish);
  const categories = buildCategoryViews(data.categories, countDishesByCategory(data.dishes), selectedCategoryUuid);
  const selectedIndex = categories.findIndex((category) => category.isSelected);
  const inspector = resolveInspectorState(state, detail, selectedCategoryUuid);
  const dishSiblings = dish ? data.dishes.filter((sibling) => sibling.category?.uuid === dish.category?.uuid) : [];
  const dishCategoryName = data.categories.find((category) => category.uuid === dish?.category?.uuid)?.name;
  const inspectorAlert = getAreaAlert(feedback, 'dish');

  return {
    // Forms post to the resolved selection, so a rejected one re-renders exactly what was on screen
    formState: { ...state, categoryUuid: selectedCategoryUuid },
    categories,
    selectedCategory: categories[selectedIndex],
    categoryMove: getMoveAvailability(selectedIndex, categories.length),
    dishCards: selectedCategoryUuid
      ? buildDishCards(data.dishes, selectedCategoryUuid, data.restaurant.config.currency, dish?.uuid, isArEnabled(data.restaurant.config))
      : [],
    newDishHref: buildStudioPath({ categoryUuid: selectedCategoryUuid, isNewDish: true }),
    closeInspectorHref: buildStudioPath({ categoryUuid: selectedCategoryUuid }),
    inspector,
    inspectorCategoryName: dishCategoryName ?? categories[selectedIndex]?.name ?? '',
    dishMove: getMoveAvailability(
      dishSiblings.findIndex((sibling) => sibling.uuid === dish?.uuid),
      dishSiblings.length,
    ),
    categorySelectOptions: buildCategorySelectOptions(data.categories),
    openOptionUuid: resolveOpenOptionUuid(feedback, state.optionUuid),
    categoryAlert: getAreaAlert(feedback, 'category') ?? (inspector.kind === 'closed' ? inspectorAlert : undefined),
    inspectorAlert: inspector.kind === 'closed' ? undefined : inspectorAlert,
  };
};
