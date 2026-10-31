import type { IconName } from '@flavorview/ui/icon-registry';

export type NavItem = { label: string; href: string; icon: IconName };

export const NAV_ITEMS: NavItem[] = [
  { label: 'Inicio', href: '/', icon: 'layout-grid' },
  { label: 'Menú', href: '/menu', icon: 'utensils-crossed' },
  { label: 'QR y marca', href: '/qr', icon: 'qr-code' },
  { label: 'Restaurante', href: '/restaurante', icon: 'store' },
];

// The menu studio opens the new dish form when it sees this query
export const NEW_DISH_PATH = '/menu?nuevo=1';
