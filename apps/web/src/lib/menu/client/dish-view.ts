import { v4 as uuidv4 } from 'uuid';
import { DISH_VIEW_ENDPOINT, DISH_VIEW_SESSION_STORAGE_KEY } from '../constants';
import { detectArPlatform } from '../menu-view';

// Reports that a diner opened a dish. Anonymous (a per-tab visit id), fire-and-forget, and silent on any failure
const PREVIEW_SELECTOR = 'html[data-preview]';
const JSON_CONTENT_TYPE = 'application/json';

// The owner's preview of the menu must not count as a diner
const isPreview = (): boolean => document.querySelector(PREVIEW_SELECTOR) !== null;

// One id per browser tab; without sessionStorage (blocked) it lasts as long as the page
let fallbackSessionId: string | undefined;

const readSessionId = (): string => {
  try {
    const stored = window.sessionStorage.getItem(DISH_VIEW_SESSION_STORAGE_KEY);
    if (stored) return stored;
    const created = uuidv4();
    window.sessionStorage.setItem(DISH_VIEW_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    fallbackSessionId ??= uuidv4();
    return fallbackSessionId;
  }
};

export const trackDishView = (slug: string, dishUuid: string): void => {
  if (isPreview()) return;
  const body = JSON.stringify({
    slug,
    dishUuid,
    sessionId: readSessionId(),
    platform: detectArPlatform(navigator.userAgent, navigator.maxTouchPoints),
  });
  try {
    if (navigator.sendBeacon?.(DISH_VIEW_ENDPOINT, new Blob([body], { type: JSON_CONTENT_TYPE }))) return;
    void fetch(DISH_VIEW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': JSON_CONTENT_TYPE },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // A statistic is never worth an error for the diner
  }
};
