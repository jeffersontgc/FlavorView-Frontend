import type { MenuDish, MenuSection } from '../menu-view';

// Sample dishes for the owner's preview of a menu that has none yet (PHOTO-CREDITS.md next to this file has the photo credits)

const SAMPLE_PHOTO_DIRECTORY = '/preview';

const buildSampleDish = (uuid: string, slug: string, name: string, description: string, price: number, photo: string): MenuDish => {
  const photoUrl = `${SAMPLE_PHOTO_DIRECTORY}/${photo}`;
  return {
    uuid,
    name,
    slug,
    description,
    price,
    imageUrl: photoUrl,
    imageUrls: [photoUrl],
    modelGlbUrl: null,
    modelUsdzUrl: null,
    options: [],
  };
};

export const SAMPLE_SECTIONS: readonly MenuSection[] = [
  {
    uuid: '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e0001',
    name: 'Entradas',
    slug: 'entradas',
    description: null,
    icon: 'salad',
    dishes: [
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1001',
        'ensalada-de-la-casa',
        'Ensalada de la casa',
        'Hojas frescas, tomate, pepino y aderezo de limón.',
        180,
        'house-salad.webp',
      ),
    ],
  },
  {
    uuid: '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e0002',
    name: 'Platos fuertes',
    slug: 'platos-fuertes',
    description: null,
    icon: 'beef',
    dishes: [
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1002',
        'hamburguesa-clasica',
        'Hamburguesa clásica',
        'Carne de res, queso, lechuga y tomate, con papas.',
        260,
        'classic-burger.webp',
      ),
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1003',
        'salmon-a-la-plancha',
        'Salmón a la plancha',
        'Filete de salmón con espinacas y salsa de pepino.',
        420,
        'grilled-salmon.webp',
      ),
    ],
  },
  {
    uuid: '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e0003',
    name: 'Pizzas',
    slug: 'pizzas',
    description: null,
    icon: 'pizza',
    dishes: [
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1004',
        'pizza-margarita',
        'Pizza margarita',
        'Tomate, mozzarella y albahaca fresca.',
        310,
        'margherita-pizza.webp',
      ),
    ],
  },
  {
    uuid: '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e0004',
    name: 'Desayunos y café',
    slug: 'desayunos-y-cafe',
    description: null,
    icon: 'coffee',
    dishes: [
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1005',
        'cafe-de-matagalpa',
        'Café de Matagalpa',
        'Café de altura, tostado en Nicaragua.',
        70,
        'coffee.webp',
      ),
      buildSampleDish(
        '6f1c2a10-0b6e-4c55-9d0a-5b1f1a7e1006',
        'pancakes-con-frutas',
        'Pancakes con frutas',
        'Torre de pancakes con banano, almendras y miel.',
        190,
        'pancakes.webp',
      ),
    ],
  },
];
