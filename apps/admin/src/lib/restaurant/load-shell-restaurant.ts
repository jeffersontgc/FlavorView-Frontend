import type { AstroCookies } from 'astro';
import { ShellRestaurantDocument, type ShellRestaurantQuery } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';

export type ShellRestaurant = ShellRestaurantQuery['myRestaurant'];

export type ShellRestaurantResult =
  | { restaurant: ShellRestaurant; errorMessage?: undefined }
  | { restaurant?: undefined; errorMessage: string };

export const SHELL_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar los datos de tu restaurante.',
  FALLBACK_NAME: 'Mi restaurante',
} as const;

// The public menu shows only when root keeps the restaurant on and its owner is active
export const isRestaurantLive = ({ isActive, status }: ShellRestaurant): boolean => isActive && status === 'ACTIVE';

export const loadShellRestaurant = async (cookies: AstroCookies): Promise<ShellRestaurantResult> => {
  try {
    const { data } = await apiRequest(ShellRestaurantDocument, {}, { cookies });
    return { restaurant: data.myRestaurant };
  } catch {
    // The page still renders: the shell shows a fallback name and the error with a retry link
    return { errorMessage: SHELL_MESSAGES.LOAD_FAILED };
  }
};
