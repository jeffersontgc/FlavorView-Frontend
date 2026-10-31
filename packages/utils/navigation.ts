const HOME_PATH = '/';

// The home item only matches itself; any other item also matches its subpages
export const isActiveNavItem = (itemHref: string, currentPath: string): boolean =>
  itemHref === HOME_PATH ? currentPath === HOME_PATH : currentPath === itemHref || currentPath.startsWith(`${itemHref}/`);
