import type { IconName } from '@flavorview/ui/icon-registry';
import { HOME_PATH } from './auth/constants';

export type NavItem = { label: string; href: string; icon: IconName };

export const NAV_ITEMS: NavItem[] = [
  { label: 'Inicio', href: '/', icon: 'home' },
  { label: 'Restaurantes', href: '/restaurants', icon: 'store' },
  { label: 'Usuarios', href: '/users', icon: 'users' },
  { label: 'Categorías', href: '/categories', icon: 'tag' },
];


export const isActiveNavItem = (itemHref: string, currentPath: string): boolean =>
  itemHref === HOME_PATH ? currentPath === HOME_PATH : currentPath === itemHref || currentPath.startsWith(`${itemHref}/`);
