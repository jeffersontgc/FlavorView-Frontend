import { ApiError } from '@flavorview/utils/api-error';
import type { PublicMenuWithoutGalleryQuery } from '../../../graphql/generated/graphql';
import type { PublicMenu } from './menu-view';

const GALLERY_FIELD = 'imageUrls';

type MenuWithoutGallery = PublicMenuWithoutGalleryQuery['publicMenu'];

// An API deployed before the photo gallery refuses the query: GraphQL names the unknown field in its message
export const isMissingGalleryError = (error: unknown): boolean =>
  error instanceof ApiError && error.message.includes(`"${GALLERY_FIELD}"`);

// Without the gallery each dish has at most its main photo
export const addSinglePhotoGallery = (menu: MenuWithoutGallery): PublicMenu => ({
  ...menu,
  categories: menu.categories.map((category) => ({
    ...category,
    dishes: category.dishes.map((dish) => ({ ...dish, imageUrls: dish.imageUrl ? [dish.imageUrl] : [] })),
  })),
});
