import { createHmac, randomBytes } from 'node:crypto';
import { FLAVORVIEW_FILES_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';

// Server settings of the menu images, read at runtime

const SIGNING_KEY_LABEL = 'flavorview-menu-image-urls';
const RANDOM_KEY_BYTES = 32;

let signingKey: Buffer | undefined;

// Derived from the internal secret, so every instance (and a restarted one) accepts the URLs the others rendered.
// Without it (development) each process has its own key: production must set FLAVORVIEW_INTERNAL_SECRET
export const getImageSigningKey = (): Buffer => {
  signingKey ??= FLAVORVIEW_INTERNAL_SECRET
    ? createHmac('sha256', FLAVORVIEW_INTERNAL_SECRET).update(SIGNING_KEY_LABEL).digest()
    : randomBytes(RANDOM_KEY_BYTES);
  return signingKey;
};

// Our own storage: its images are trusted as configured (http on this machine in development)
export const getStorageBaseUrl = (): string | null => FLAVORVIEW_FILES_URL ?? null;
