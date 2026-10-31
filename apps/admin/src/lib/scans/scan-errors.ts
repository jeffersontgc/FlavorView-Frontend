import { ApiError, type ApiErrorCode } from '@flavorview/utils/api-error';
import { MAX_SCANS_PER_DISH, MIN_SCAN_PHOTOS } from './scan-constants';

export const SCAN_ERROR_MESSAGES = {
  AR_INACTIVE: 'Los platos en 3D no están activos para tu restaurante. Escríbenos para activarlos',
  AR_LIMIT_REACHED: 'Alcanzaste el límite de platos en 3D de tu restaurante. Escríbenos para ampliarlo',
  DISH_SCAN_LIMIT: `Este plato ya usó sus ${MAX_SCANS_PER_DISH} escaneos. Escríbenos si necesitas más`,
  NOT_ENOUGH_PHOTOS: `Faltan fotos: necesitas al menos ${MIN_SCAN_PHOTOS} para crear el modelo 3D`,
  NOT_FOUND: 'Este plato o escaneo ya no existe. Recarga la página.',
  DISH_SCAN_NOT_SUBMITTABLE: 'Este escaneo ya no se puede enviar. Empieza uno nuevo.',
  DISH_SCAN_NOT_READY: 'El modelo 3D todavía no está listo.',
  DISH_SCAN_NOT_DISCARDABLE: 'Este escaneo ya no se puede descartar.',
  GENERIC: 'No se pudo completar la operación. Inténtalo de nuevo.',
} as const;

type ScanErrorKey = keyof typeof SCAN_ERROR_MESSAGES;

export type ScanFailure = { ok: false; code: ApiErrorCode; message: string };

const isScanErrorKey = (code: string): code is ScanErrorKey => Object.hasOwn(SCAN_ERROR_MESSAGES, code);

// Raw API messages could leak internals: only copy written here is shown. A network failure
// already carries a safe message
export const toScanFailure = (error: unknown): ScanFailure => {
  if (!(error instanceof ApiError)) return { ok: false, code: 'INTERNAL_SERVER_ERROR', message: SCAN_ERROR_MESSAGES.GENERIC };
  if (error.code === 'NETWORK_ERROR') return { ok: false, code: error.code, message: error.message };
  const message = isScanErrorKey(error.code) ? SCAN_ERROR_MESSAGES[error.code] : SCAN_ERROR_MESSAGES.GENERIC;
  return { ok: false, code: error.code, message };
};
