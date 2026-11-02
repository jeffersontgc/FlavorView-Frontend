import { validate, version } from 'uuid';
import type { ArPlatform } from './menu-view';
import { MAX_MENU_SLUG_LENGTH } from './constants';

export type DishViewPayload = {
  slug: string;
  dishUuid: string;
  sessionId: string;
  platform?: ArPlatform;
};

const PLATFORMS: readonly ArPlatform[] = ['ios', 'android', 'other'];

const isUuidV4 = (value: unknown): value is string => typeof value === 'string' && validate(value) && version(value) === 4;

const isPlatform = (value: unknown): value is ArPlatform => PLATFORMS.some((platform) => platform === value);

// What the browser sent, narrowed to what the API accepts; null for anything else (the endpoint then does nothing)
export const parseDishViewPayload = (raw: unknown): DishViewPayload | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const { slug, dishUuid, sessionId, platform } = raw as Record<string, unknown>;
  if (typeof slug !== 'string' || !slug || slug.length > MAX_MENU_SLUG_LENGTH) return null;
  if (!isUuidV4(dishUuid) || !isUuidV4(sessionId)) return null;
  return { slug, dishUuid, sessionId, ...(isPlatform(platform) ? { platform } : {}) };
};
