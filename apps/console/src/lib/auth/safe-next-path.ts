import { HOME_PATH, NEXT_PATH_MAX_LENGTH } from './constants';

// Browsers read "\" as "/" and drop tabs and newlines, so "/\evil.com" or "/\t/evil.com" leave the site
const UNSAFE_PATH_PATTERN = /^\/\/|[\u0000-\u001f\u007f\\]/;

// Placeholder origin: only used to parse the path and to prove it stays on the same site
const PARSING_ORIGIN = 'http://console.local';

// Returns an internal, percent-encoded path (a Location header only carries Latin-1), or the home page
export const toSafeNextPath = (next: string | null): string => {
  if (!next || !next.startsWith('/') || UNSAFE_PATH_PATTERN.test(next)) return HOME_PATH;
  try {
    const url = new URL(next, PARSING_ORIGIN);
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Longer than the sign in form accepts: the form would be rejected without a visible field
    return url.origin === PARSING_ORIGIN && path.length <= NEXT_PATH_MAX_LENGTH ? path : HOME_PATH;
  } catch {
    // Not parseable as a path: never redirect to it
    return HOME_PATH;
  }
};
