import { join, resolve } from 'node:path';

// Folders the suite works with. Everything it writes lives under e2e/.cache (git-ignored) or the OS temp dir

export const WEB_FE_DIR = resolve(import.meta.dirname, '../..');
export const WEB_BE_DIR = resolve(WEB_FE_DIR, '../web-be');
export const WEB_BE_ENV_FILE = join(WEB_BE_DIR, '.env');
export const E2E_DIR = join(WEB_FE_DIR, 'e2e');
export const CACHE_DIR = join(E2E_DIR, '.cache');
export const LOGS_DIR = join(CACHE_DIR, 'logs');
export const AUTH_DIR = join(CACHE_DIR, 'auth');
export const RUNTIME_FILE = join(CACHE_DIR, 'runtime.json');
export const CAMERA_VIDEO_FILE = join(CACHE_DIR, 'dish-camera.y4m');
export const DISH_PHOTO_FILE = join(E2E_DIR, 'fixtures', 'dish-photo.jpg');
export const ADMIN_SERVER_ENTRY = join(WEB_FE_DIR, 'apps', 'admin', 'dist', 'server', 'entry.mjs');
export const CONSOLE_SERVER_ENTRY = join(WEB_FE_DIR, 'apps', 'console', 'dist', 'server', 'entry.mjs');
export const WEB_SERVER_ENTRY = join(WEB_FE_DIR, 'apps', 'web', 'dist', 'server', 'entry.mjs');
// A small real glTF model (web-be test fixture) for the menu 3D viewer
export const PLATE_MODEL_FILE = join(WEB_BE_DIR, 'test', 'fixtures', 'plate.glb');
