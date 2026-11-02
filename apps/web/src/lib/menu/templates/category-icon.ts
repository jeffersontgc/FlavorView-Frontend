import { ICON_REGISTRY, type IconName } from '@flavorview/ui/icon-registry';

// Lateral's rail icon when the owner picked none, or one this web does not know yet (an API ahead of it)
export const DEFAULT_CATEGORY_ICON: IconName = 'utensils';

const isIconName = (value: string): value is IconName => Object.hasOwn(ICON_REGISTRY, value);

export const resolveCategoryIcon = (icon: string | null | undefined): IconName =>
  icon != null && isIconName(icon) ? icon : DEFAULT_CATEGORY_ICON;
