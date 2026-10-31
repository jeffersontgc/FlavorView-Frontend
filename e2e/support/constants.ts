// Values shared by the setup and the specs

// Every row the suite creates starts with this, so the teardown deletes only what the suite made
export const E2E_PREFIX = 'e2e-';
export const E2E_EMAIL_DOMAIN = 'example.com';
// Temp folders of the API storage: os.tmpdir()/flavorview-e2e-<run>
export const STORAGE_DIR_PREFIX = 'flavorview-e2e-';
// The API runs on its own database of the local Postgres (never the user's): <POSTGRES_DB>_e2e
export const E2E_DATABASE_SUFFIX = '_e2e';

// Ports owned by the user's own servers: never bound, never stopped
export const RESERVED_PORTS: ReadonlySet<number> = new Set([3000, 3010, 3011, 3012, 4321, 4322, 4324, 4399, 5432]);

export const HOST = 'localhost';
export const SERVER_BOOT_TIMEOUT_MS = 120_000;
export const BUILD_TIMEOUT_MS = 600_000;

// Fake provider: the first download of every job fails once, so each scan pins "a download retry never
// creates a second job"
export const FAKE_DOWNLOAD_FAILURES = 1;

export const OWNER_PASSWORD = 'E2e-Owner-Pass!2026';

// Spec values (task brief)
export const AR_LIMIT = 2;
export const PLATE_DIAMETER_CM = 27;
export const MAX_MODEL_BYTES = 5 * 1024 * 1024;
export const GLB_CONTENT_TYPE = 'model/gltf-binary';
export const USDZ_CONTENT_TYPE = 'model/vnd.usdz+zip';
export const MIN_SCAN_PHOTOS = 20;
export const MAX_SCANS_PER_DISH = 3;

// Copy the owner must see (spec text, verbatim)
export const AR_INACTIVE_COPY = 'Los platos en 3D no están activos para tu restaurante. Escríbenos para activarlos';
export const AR_LIMIT_COPY = 'Alcanzaste el límite de platos en 3D de tu restaurante. Escríbenos para ampliarlo';
export const DISH_SCAN_LIMIT_COPY = 'Este plato ya usó sus 3 escaneos. Escríbenos si necesitas más';

// A scan takes ~20 s at the fake provider plus the real optimizer and USDZ packager
export const SCAN_PROCESSING_TIMEOUT_MS = 240_000;
