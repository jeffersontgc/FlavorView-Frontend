import { getVisibleSections, type PublicMenu } from '../menu-view';
import { SAMPLE_SECTIONS } from './sample-menu';

// A menu with no visible dishes would preview as an empty page: it gets the sample categories and dishes, and keeps
// the restaurant's logo, cover, color and name. featuredDishUuid points at a sample dish only for the Impacto template
const IMPACT_TEMPLATE = 'IMPACTO';
const FEATURED_SAMPLE_SECTION_INDEX = 1;

export const withSampleDishes = (menu: PublicMenu): { menu: PublicMenu; isSample: boolean } => {
  if (getVisibleSections(menu).length > 0) return { menu, isSample: false };
  const categories = SAMPLE_SECTIONS.map((section) => ({ ...section, dishes: [...section.dishes] }));
  const featuredDishUuid = menu.menuTemplate === IMPACT_TEMPLATE ? (categories[FEATURED_SAMPLE_SECTION_INDEX]?.dishes[0]?.uuid ?? null) : null;
  return { menu: { ...menu, categories, featuredDishUuid }, isSample: true };
};
