import type { MenuDish } from '../menu-view';

export type MosaicoTiles = { wide: MenuDish | null; tiles: MenuDish[]; textList: MenuDish[] };

const hasPhoto = (dish: MenuDish): boolean => Boolean(dish.imageUrl);

// Mosaico's bento: the first dish with a photo takes the wide piece (photo + text), the other dishes with a photo the
// 4:3 tiles in two columns. Dishes without a photo leave the bento for a plain list at the end of the category
export const buildMosaicoTiles = (dishes: MenuDish[]): MosaicoTiles => {
  const [wide = null, ...tiles] = dishes.filter(hasPhoto);
  return { wide, tiles, textList: dishes.filter((dish) => !hasPhoto(dish)) };
};
