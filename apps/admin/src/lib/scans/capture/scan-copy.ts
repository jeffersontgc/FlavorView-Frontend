import { MAX_PLATE_DIAMETER_CM, MIN_PLATE_DIAMETER_CM } from '../scan-constants';
import { MAX_SCAN_PHOTOS, type ScanRing } from './capture-constants';
import type { CaptureNotice } from './capture-session-types';
import type { CaptureStoreErrorCode } from './capture-store';
import type { QualityHint } from './quality-check';
import type { UploadHaltReason } from './upload-queue';

// Every Spanish string of the scan flow (spec §4, mockup escaneo-3d.html). Server-side error copy for the
// actions lives in ../scan-errors.ts

const MEGABYTE = 1024 * 1024;

const formatMegabytes = (bytes: number): string => `${Math.max(0, Math.round(bytes / MEGABYTE))} MB`;

// Models are a few MB: one decimal ("1.4 MB"), never "0 MB"
const formatModelMegabytes = (bytes: number): string => `${(bytes / MEGABYTE).toFixed(1)} MB`;

const pluralize = (count: number, singular: string, plural: string): string => `${count} ${count === 1 ? singular : plural}`;

export const RING_LABELS: Readonly<Record<ScanRing, string>> = { low: 'Baja', top: 'Arriba' };

export const RING_DIAL_LABELS: Readonly<Record<ScanRing, string>> = { low: 'vuelta baja', top: 'desde arriba' };

// The ring as a noun inside a sentence ("Falta un lado en la vuelta desde arriba")
const RING_TURN_LABELS: Readonly<Record<ScanRing, string>> = { low: 'vuelta baja', top: 'vuelta desde arriba' };

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// One hint at a time, always text and color (spec §4.4)
export const QUALITY_HINT_COPY: Readonly<Record<QualityHint, string>> = {
  too_dark: 'Muy oscuro · acércate a la luz',
  too_bright: 'Mucha luz · evita el foco directo',
  blurry: 'Más despacio',
  off_center: 'Centra el plato',
  too_close: 'Un paso atrás',
  too_far: 'Acércate',
  tilted: 'Endereza el teléfono',
  ok: 'Bien · sigue caminando despacio',
};

export const CAPTURE_NOTICE_COPY: Readonly<Record<CaptureNotice, string>> = {
  camera_denied: 'Necesitamos la cámara para escanear el plato.',
  sensor_denied: 'Sin acceso al movimiento del teléfono: contaremos las fotos en lugar de medir la vuelta.',
  fallback_mode: 'Tu teléfono no mide bien la vuelta. Seguimos contando fotos: camina despacio alrededor del plato.',
  ring_incomplete: 'Todavía falta completar la vuelta. Sigue caminando alrededor del plato.',
  max_photos: `Llegaste al máximo de ${MAX_SCAN_PHOTOS} fotos. Ya puedes terminar.`,
  storage_full: 'Tu teléfono se quedó sin espacio para guardar fotos. Libera espacio y toca reanudar.',
  scan_gone: 'Este escaneo ya no existe. Vuelve al plato y empieza uno nuevo.',
  scan_locked: 'Este escaneo ya se envió y no acepta más fotos.',
  session_expired: 'Tu sesión se cerró. Inicia sesión de nuevo: tus fotos siguen guardadas en el teléfono.',
};

export const STORE_ERROR_COPY: Readonly<Record<CaptureStoreErrorCode, string>> = {
  quota_exceeded: 'Tu teléfono se quedó sin espacio para guardar fotos. Libera espacio y vuelve a intentarlo.',
  unavailable: 'Este navegador no puede guardar las fotos. Abre el panel en Chrome o Safari.',
  blocked: 'El escaneo está abierto en otra pestaña. Ciérrala y vuelve a intentarlo.',
  transaction_failed: 'No pudimos guardar la foto en el teléfono. Inténtalo de nuevo.',
};

export const UPLOAD_HALT_COPY: Readonly<Record<UploadHaltReason, string>> = {
  unauthorized: CAPTURE_NOTICE_COPY.session_expired,
  scan_gone: CAPTURE_NOTICE_COPY.scan_gone,
  scan_locked: CAPTURE_NOTICE_COPY.scan_locked,
};

export const SCAN_COPY = {
  card: {
    title: 'Dale vida en 3D',
    body: 'Tus clientes lo verán sobre su mesa con realidad aumentada.',
    action: 'Escanear plato',
    duration: 'Unos 2 minutos · 2 vueltas alrededor del plato',
    inactive: 'Los platos en 3D no están activos para tu restaurante. Escríbenos para activarlos',
    limitReached: (used: number, limit: number) => `Usaste ${used} de ${limit} platos en 3D`,
    scansLeft: (count: number) => `${count === 1 ? 'Te queda' : 'Te quedan'} ${pluralize(count, 'escaneo', 'escaneos')} para este plato`,
    inProgress: 'Escaneo en curso',
    ready: 'Tu modelo 3D está listo para revisar',
    failed: 'No pudimos crear el modelo 3D',
    retry: 'Intentar de nuevo',
    saveFirst: 'Guarda el plato para poder escanearlo.',
    unfinished: 'Tienes un escaneo sin terminar',
    unfinishedHint: 'Tus fotos siguen guardadas en el teléfono donde escaneaste.',
    continueScan: 'Continuar escaneo',
    viewProgress: 'Ver progreso',
    review: 'Revisar modelo',
    stageLine: (stageLabel: string) => `Ahora: ${stageLabel}`,
    quotaLine: (used: number, limit: number) => `${used} de ${limit} platos en 3D`,
    desktopTitle: 'Escanea con tu teléfono',
    desktopBody: 'Apunta la cámara de tu teléfono a este código para abrir este plato y empezar.',
    qrLabel: 'Código QR para abrir el escaneo de este plato en el teléfono',
  },
  prepare: {
    eyebrow: 'Antes de empezar',
    title: 'Prepara la escena',
    step: '1 de 2',
    tips: [
      { title: 'Luz pareja y suave', body: 'Cerca de una ventana o con todas las luces. Sin foco directo ni flash.' },
      { title: 'Espacio para dar la vuelta', body: 'Pon el plato en una mesa libre, lejos de la pared, para caminar alrededor.' },
      { title: 'Superficie mate y lisa', body: 'Mesa de madera o mantel liso. Evita vidrio, metal o manteles con dibujos.' },
      { title: 'El plato como se sirve', body: 'Recién servido, borde limpio, sin cubiertos ni vasos alrededor.' },
      { title: 'No muevas el plato', body: 'Muévete tú. El plato se queda quieto hasta terminar.' },
    ],
    next: 'Siguiente',
    dontShowAgain: 'No volver a mostrar',
  },
  howToMove: {
    eyebrow: 'Así se escanea',
    title: 'Cómo moverte',
    step: '2 de 2',
    illustrationLabel: 'Dos vueltas alrededor del plato: una a la altura del borde y otra desde arriba',
    illustrationRings: { low: '1 · baja', top: '2 · arriba' } as Readonly<Record<ScanRing, string>>,
    rings: [
      { title: 'Vuelta baja', body: 'Camina alrededor del plato con el teléfono a la altura del borde, a un brazo de distancia.' },
      { title: 'Desde arriba', body: 'Da otra vuelta con el teléfono por encima del plato, apuntando hacia abajo para ver la parte de adentro.' },
    ],
    openCamera: 'Abrir cámara',
    permissionNote: 'Al tocar "Abrir cámara" el navegador pide permiso de cámara y de movimiento (para medir la vuelta).',
  },
  camera: {
    photoCount: (count: number) => `${pluralize(count, 'foto', 'fotos')} · captura automática`,
    dialLabel: (ring: ScanRing, percent: number) => `${RING_DIAL_LABELS[ring]}: ${percent} por ciento`,
    ringTabsLabel: 'Vueltas',
    ringDone: (ring: ScanRing) => `${capitalize(RING_TURN_LABELS[ring])} lista`,
    levelLabel: 'Altura del teléfono',
    levelHigh: 'alto',
    levelLow: 'bajo',
    exit: 'Salir',
    help: 'Ayuda',
    torchOn: 'Encender linterna',
    torchOff: 'Apagar linterna',
    pause: 'Pausar',
    resume: 'Reanudar',
    undo: 'Deshacer la última foto',
    shutter: 'Tomar foto',
    finish: 'Terminar',
    exitKeepsPhotos: 'Tus fotos quedan guardadas en el teléfono. Puedes seguir después.',
    photoCountMode: 'Modo por cantidad de fotos',
    exitTitle: '¿Salir del escaneo?',
    exitConfirm: 'Salir',
    exitCancel: 'Seguir escaneando',
    paused: 'En pausa · toca el botón rojo para seguir',
    starting: 'Abriendo la cámara…',
    waitingSensor: 'Midiendo la vuelta…',
    finishHint: 'Vuelta completa · toca Terminar',
    rotateTitle: 'Gira el teléfono',
    rotateBody: 'El escaneo funciona con el teléfono en vertical.',
    helpTitle: 'Cómo moverte',
    helpClose: 'Entendido',
    manualShot: 'Tomar una foto ahora',
    cameraLost: 'La cámara se cerró. Toca reanudar para abrirla de nuevo.',
    storeFailed: 'No pudimos guardar la última foto. Seguimos con la siguiente.',
    noticeClose: 'Cerrar aviso',
  },
  permissions: {
    cameraDeniedTitle: 'Sin acceso a la cámara',
    cameraDeniedBody: 'Para escanear el plato necesitamos la cámara trasera. Actívala y vuelve a intentarlo:',
    cameraDeniedStepsAndroid: [
      'Toca el candado junto a la dirección de la página.',
      'Entra a Permisos y activa Cámara.',
      'Vuelve aquí y toca "Intentar de nuevo".',
    ],
    cameraDeniedStepsIos: [
      'Abre Ajustes → Safari → Cámara.',
      'Elige "Preguntar" o "Permitir".',
      'Vuelve aquí y toca "Intentar de nuevo".',
    ],
    sensorDeniedTitle: 'Sin acceso al movimiento',
    sensorDeniedBody:
      'Sin el permiso de movimiento no podemos medir la vuelta. Igual puedes escanear: tomaremos fotos cada pocos pasos y contaremos cuántas faltan.',
    sensorDeniedStepsIos: [
      'Cierra esta pestaña y vuelve a abrir el escaneo.',
      'Cuando Safari pregunte por "Movimiento y orientación", toca Permitir.',
    ],
    retry: 'Intentar de nuevo',
    continueWithoutSensor: 'Seguir sin medir la vuelta',
    androidLabel: 'En Android (Chrome)',
    iosLabel: 'En iPhone (Safari)',
    otherDevice: 'En otro teléfono',
    back: 'Volver al plato',
  },
  resume: {
    title: 'Escaneo sin terminar',
    body: (count: number) => `Tienes ${pluralize(count, 'foto guardada', 'fotos guardadas')} de este plato en el teléfono.`,
    elsewhere: 'Este escaneo empezó en otro teléfono o se borraron sus fotos. Empieza uno nuevo para seguir.',
    continueScan: 'Continuar escaneo',
    restart: 'Empezar de nuevo',
    restartHint: 'Empezar de nuevo borra las fotos guardadas de este escaneo.',
  },
  start: {
    loading: 'Preparando el escaneo…',
    failed: 'No pudimos preparar el escaneo. Revisa tu conexión e inténtalo de nuevo.',
  },
  review: {
    title: '¡Buen escaneo!',
    photos: (count: number) => pluralize(count, 'foto', 'fotos'),
    coverage: (percent: number) => `Cobertura ${percent}%`,
    discarded: (count: number) =>
      count === 1 ? 'Descartamos 1 foto movida. No hace falta repetirla.' : `Descartamos ${count} fotos movidas. No hace falta repetirlas.`,
    missingSector: (ring: ScanRing) => `Falta un lado en la ${RING_TURN_LABELS[ring]}`,
    recaptureSector: 'Volver solo a esa parte',
    diameterLabel: 'Diámetro del plato (cm)',
    diameterHint: 'Mide el plato de borde a borde. Así el modelo queda en tamaño real.',
    diameterError: `Escribe un diámetro entre ${MIN_PLATE_DIAMETER_CM} y ${MAX_PLATE_DIAMETER_CM} cm`,
    uploading: (uploadedBytes: number, percent: number) => `Subiendo ${formatMegabytes(uploadedBytes)} · ${percent}%`,
    uploadingTitle: 'Subiendo',
    uploadAmount: (uploadedBytes: number, percent: number) => `${formatMegabytes(uploadedBytes)} · ${percent}%`,
    uploaded: 'Fotos subidas',
    resumable: 'Si se corta el internet, sigue desde donde quedó.',
    offline: 'Sin internet. La subida sigue sola cuando vuelva la conexión.',
    uploadStalled: 'Algunas fotos no se pudieron subir. Toca para reintentar.',
    rejectedPhotos: (count: number) => `${pluralize(count, 'foto no válida', 'fotos no válidas')}: no se subirán`,
    createModel: 'Crear modelo 3D',
    creatingModel: 'Enviando…',
    waitingUpload: (pending: number) => `Esperando ${pluralize(pending, 'foto', 'fotos')} por subir…`,
    retryUpload: 'Reintentar la subida',
    addMore: 'Agregar más fotos',
    thumbsLabel: 'Fotos del escaneo',
    morePhotos: (count: number) => `+${count}`,
    note: 'Antes de subir revisamos nitidez y cobertura. Si falta un lado, puedes volver solo a esa parte.',
  },
  processing: {
    title: 'Creando tu modelo 3D',
    subtitle: 'Esto toma unos minutos',
    canClose: 'Puedes cerrar esta pantalla. Te avisamos cuando esté listo.',
    stages: ['Fotos recibidas', 'Armando la forma', 'Pintando texturas', 'Ajustando al tamaño real y aligerando', 'Preparando para iPhone y Android'],
    notifyHint: 'Te avisaremos aquí y en Inicio',
    offline: 'Sin conexión. Seguimos revisando cuando vuelva.',
    stageDone: 'listo',
    stageNow: 'en curso',
  },
  result: {
    title: 'Tu plato en 3D',
    badge: 'Listo',
    viewerHint: 'Gira con el dedo',
    viewInAr: 'Ver en mi mesa (AR)',
    useInMenu: 'Usar en el menú',
    rescan: 'Volver a escanear',
    replaceConfirm: 'Este plato ya tiene un modelo 3D. ¿Quieres reemplazarlo por el nuevo?',
    replaceAction: 'Reemplazar',
    cancel: 'Cancelar',
    failedTitle: 'No pudimos crear el modelo 3D',
    failedFallback: 'Algo salió mal al procesar las fotos.',
    retry: 'Intentar de nuevo',
    loading: 'Cargando el modelo 3D…',
    loadError: 'No se pudo cargar el modelo 3D. Revisa tu conexión y vuelve a intentarlo.',
    reload: 'Volver a cargar',
    arUnavailable: 'Tu teléfono no puede mostrar este modelo en realidad aumentada.',
    viewerLabel: (dishName: string) => `Vista previa 3D de ${dishName}`,
    replaceTitle: 'Reemplazar el modelo 3D',
    applying: 'Guardando…',
    applied: 'Listo: tu plato ya se ve en 3D en el menú.',
    sizeLine: (bytes: number) => `${formatModelMegabytes(bytes)} · .glb y .usdz`,
    backToDish: 'Volver al plato',
  },
  desktop: {
    title: 'El escaneo se hace con el teléfono',
    body: 'Escanea este código con tu teléfono para abrir este mismo plato y empezar.',
    alternative: 'O entra a tu panel desde el teléfono: Menú → este plato → Escanear plato.',
    eyebrow: 'En computadora',
    noCamera: 'No encontramos una cámara en este dispositivo.',
  },
} as const;
