import type { AstroCookies } from 'astro';
import { MyRestaurantDocument, type MyRestaurantQuery } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { toRestaurantLoadError } from './restaurant-errors';

export type MyRestaurant = MyRestaurantQuery['myRestaurant'];

export type MyRestaurantResult =
  | { restaurant: MyRestaurant; errorMessage?: undefined }
  | { restaurant?: undefined; errorMessage: string };

export const loadMyRestaurant = async (cookies: AstroCookies): Promise<MyRestaurantResult> => {
  try {
    const { data } = await apiRequest(MyRestaurantDocument, {}, { cookies });
    return { restaurant: data.myRestaurant };
  } catch (error) {
    return { errorMessage: toRestaurantLoadError(error) };
  }
};
