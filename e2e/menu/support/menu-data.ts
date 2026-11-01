// Menus the public-menu specs read (seeded once per worker, see menu-seed.ts). Names and copy are what the diner
// sees; slugs are prefixed with e2e- so the teardown finds them.

export type SeedOption = { name: string; minSelections: number; maxSelections: number; items: { name: string; additionalPrice: number }[] };

export type SeedDish = {
  name: string;
  slug: string;
  description: string | null;
  price: number;
  hasPhoto: boolean;
  hasModel: boolean;
  // Gallery files beyond the shared photo.jpg (gallery-1.jpg…): when set they are the dish's photos, in order
  galleryPhotoCount?: number;
  mainPhotoIndex?: number;
  isAvailable: boolean;
  options: SeedOption[];
};

export type SeedCategory = { name: string; slug: string; description: string | null; dishes: SeedDish[] };

export type SeedRestaurant = {
  key: 'carta' | 'bare' | 'inactive';
  name: string;
  hasLogo: boolean;
  hasCover: boolean;
  brandColor: string | null;
  isActive: boolean;
  categories: SeedCategory[];
};

const dish = (name: string, slug: string, price: number, extra: Partial<SeedDish> = {}): SeedDish => ({
  name,
  slug,
  description: 'Preparado al momento con ingredientes de la casa.',
  price,
  hasPhoto: true,
  hasModel: false,
  isAvailable: true,
  options: [],
  ...extra,
});

export const MODEL_DISH_SLUG = 'churrasco';
export const SOLD_OUT_DISH_SLUG = 'quesillo';
export const PHOTO_DISH_SLUG = 'pollo-asado';
export const GALLERY_DISH_SLUG = 'indio-viejo';
export const GALLERY_DISH_NAME = 'Indio viejo';
export const GALLERY_PHOTO_COUNT = 3;
// The owner chose the 2nd photo as main: the list and the sheet show it first
export const GALLERY_MAIN_INDEX = 1;
export const TEXT_ONLY_DISH_SLUG = 'tostones';
export const EMPTY_CATEGORY_NAME = 'Temporada';

// Full menu: logo, cover, default brand, a model dish with options, a sold-out dish, an empty category, a long list
const CARTA: SeedRestaurant = {
  key: 'carta',
  name: 'La Casona',
  hasLogo: true,
  hasCover: true,
  brandColor: '#B4441F',
  isActive: true,
  categories: [
    {
      name: 'Entradas',
      slug: 'entradas',
      description: 'Para compartir mientras llega el plato fuerte.',
      dishes: [
        dish('Vigorón', 'vigoron', 150),
        dish('Quesillo', SOLD_OUT_DISH_SLUG, 120, { isAvailable: false }),
        dish('Tostones con queso', TEXT_ONLY_DISH_SLUG, 110, { hasPhoto: false, description: 'Plátano verde frito con queso.' }),
        dish('Nacatamal', 'nacatamal', 140),
      ],
    },
    { name: EMPTY_CATEGORY_NAME, slug: 'temporada', description: null, dishes: [] },
    {
      name: 'Platos fuertes',
      slug: 'platos-fuertes',
      description: 'De la parrilla y la cocina de la casa.',
      dishes: [
        dish('Churrasco con chimichurri', MODEL_DISH_SLUG, 480, {
          hasModel: true,
          description: 'Corte de res a la parrilla, chimichurri de la casa y gallo pinto.',
          options: [
            { name: 'Término', minSelections: 1, maxSelections: 1, items: [{ name: 'Medio', additionalPrice: 0 }, { name: 'Tres cuartos', additionalPrice: 0 }] },
            { name: 'Extras', minSelections: 0, maxSelections: 2, items: [{ name: 'Queso frito', additionalPrice: 40 }] },
          ],
        }),
        dish('Pollo asado', PHOTO_DISH_SLUG, 320),
        dish(GALLERY_DISH_NAME, GALLERY_DISH_SLUG, 260, { galleryPhotoCount: GALLERY_PHOTO_COUNT, mainPhotoIndex: GALLERY_MAIN_INDEX }),
        dish('Baho', 'baho', 300),
        dish('Sopa de queso', 'sopa-de-queso', 220),
      ],
    },
    {
      name: 'Bebidas',
      slug: 'bebidas',
      description: null,
      dishes: [
        dish('Pinolillo', 'pinolillo', 60),
        dish('Cacao', 'cacao', 70),
        dish('Chicha', 'chicha', 60),
        dish('Limonada', 'limonada', 50),
      ],
    },
    { name: 'Postres', slug: 'postres', description: null, dishes: [dish('Tres leches', 'tres-leches', 90)] },
  ],
};

// No logo, no cover and a light brand color: still complete and legible
const BARE: SeedRestaurant = {
  key: 'bare',
  name: 'Café Ñandú',
  hasLogo: false,
  hasCover: false,
  brandColor: '#F2C94C',
  isActive: true,
  categories: [
    {
      name: 'Café',
      slug: 'cafe',
      description: null,
      dishes: [dish('Café de olla', 'cafe-de-olla', 45, { hasPhoto: false }), dish('Capuchino', 'capuchino', 60)],
    },
  ],
};

// Switched off by root: the menu answers MENU_UNAVAILABLE
const INACTIVE: SeedRestaurant = { ...BARE, key: 'inactive', name: 'Cerrado Temporal', isActive: false };

export const SEED_RESTAURANTS: readonly SeedRestaurant[] = [CARTA, BARE, INACTIVE];

export const EXCHANGE_RATE = 36.6;
