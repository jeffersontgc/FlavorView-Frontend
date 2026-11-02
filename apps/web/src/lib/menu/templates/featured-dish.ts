import { getVisibleSections, type MenuDish, type PublicMenu } from '../menu-view';

// Impacto's "RECOMENDADO" dish: the one the API picked (most opened in the last days), among the dishes the diner sees.
// Without a pick (an older API, or one that only computes it for Impacto) the first visible dish, as the API does
export const findFeaturedDish = (menu: Pick<PublicMenu, 'categories' | 'featuredDishUuid'>): MenuDish | null => {
  const dishes = getVisibleSections(menu).flatMap((section) => section.dishes);
  const picked = dishes.find((dish) => dish.uuid === menu.featuredDishUuid);
  return picked ?? dishes[0] ?? null;
};
