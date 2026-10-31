import type { AstroCookies } from 'astro';

const FLASH_MAX_AGE_SECONDS = 60;

type FlashConfig<TKey extends string> = {
  cookieName: string;
  // The cookie only carries a key: the copy lives here, so nothing typed by the user can end up in it
  messages: Record<TKey, string>;
  // Production cookies are sent over https only
  isSecure: boolean;
};

export type Flash<TKey extends string> = {
  setFlash: (cookies: AstroCookies, key: TKey) => void;
  // Reads and clears: a flash is shown once
  consumeFlash: (cookies: AstroCookies) => string | undefined;
};

// One-time success message left by an action for the page it redirects to
export const createFlash = <TKey extends string>({ cookieName, messages, isSecure }: FlashConfig<TKey>): Flash<TKey> => {
  const isFlashKey = (value: string): value is TKey => Object.hasOwn(messages, value);

  const setFlash = (cookies: AstroCookies, key: TKey): void => {
    cookies.set(cookieName, key, {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecure,
      path: '/',
      maxAge: FLASH_MAX_AGE_SECONDS,
    });
  };

  const consumeFlash = (cookies: AstroCookies): string | undefined => {
    const key = cookies.get(cookieName)?.value;
    if (key === undefined) return undefined;
    cookies.delete(cookieName, { path: '/' });
    return isFlashKey(key) ? messages[key] : undefined;
  };

  return { setFlash, consumeFlash };
};
