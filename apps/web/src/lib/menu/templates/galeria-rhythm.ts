import type { MenuDish } from '../menu-view';

export type GaleriaSlot =
  | { kind: 'large'; dish: MenuDish }
  | { kind: 'pair'; dishes: [MenuDish, MenuDish] }
  | { kind: 'textList'; dishes: MenuDish[] };

// Galería's rhythm: two large photos, then a pair of squares, and again
const LARGE_SLOTS_PER_CYCLE = 2;

const hasPhoto = (dish: MenuDish): boolean => Boolean(dish.imageUrl);

// Only dishes with a photo enter the rhythm; a square left alone at the end becomes large. Dishes without a photo go to
// one plain list at the end of the category
export const buildGaleriaSlots = (dishes: MenuDish[]): GaleriaSlot[] => {
  const photoDishes = dishes.filter(hasPhoto);
  const textDishes = dishes.filter((dish) => !hasPhoto(dish));
  const slots: GaleriaSlot[] = [];
  let largeInCycle = 0;
  let index = 0;
  while (index < photoDishes.length) {
    const dish = photoDishes[index];
    const partner = photoDishes[index + 1];
    if (!dish) break;
    if (largeInCycle < LARGE_SLOTS_PER_CYCLE || !partner) {
      slots.push({ kind: 'large', dish });
      largeInCycle += 1;
      index += 1;
    } else {
      slots.push({ kind: 'pair', dishes: [dish, partner] });
      largeInCycle = 0;
      index += 2;
    }
  }
  if (textDishes.length > 0) slots.push({ kind: 'textList', dishes: textDishes });
  return slots;
};
