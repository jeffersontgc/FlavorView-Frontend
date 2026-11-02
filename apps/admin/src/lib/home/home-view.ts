import { ApiError } from '@flavorview/utils/api-error';
import type { IconName } from '@flavorview/ui/icon-registry';
import type { HomeSummaryQuery } from '../../../graphql/generated/graphql';
import { CURRENCY_SYMBOLS, pluralize } from '../format';

export type HomeSummary = HomeSummaryQuery;
export type HomeRestaurant = HomeSummaryQuery['myRestaurant'];
export type HomeStats = HomeSummaryQuery['myMenuStats'];
export type RecentDish = HomeStats['recentDishes'][number];

export const MENU_PATH = '/menu';
export const HOME_QR_ID = 'home-menu-qr';
export const HOME_QR_STATUS_ID = 'home-qr-status';
const PUBLIC_MENU_PATH_PREFIX = '/menu';
const TRAILING_SLASHES = /\/+$/;
const URL_PROTOCOL = /^https?:\/\//;

export const HOME_MESSAGES = {
  LOAD_FAILED: 'No se pudo cargar tu resumen. Inténtalo de nuevo.',
  EMPTY_TITLE: 'Tu menú está vacío',
  EMPTY_MESSAGE: 'Crea tu primer plato y tu QR ya estará listo para que tus clientes lo escaneen.',
  EMPTY_ACTION: 'Crear tu primer plato',
  ALL_GOOD_TITLE: 'Todo en orden',
  ALL_GOOD_MESSAGE: 'Todos tus platos tienen foto y están disponibles.',
  UNCATEGORIZED: 'Sin categoría',
} as const;

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
export const toHomeErrorMessage = (error: unknown): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : HOME_MESSAGES.LOAD_FAILED;

export const buildPublicMenuUrl = (webBaseUrl: string, slug: string): string =>
  `${webBaseUrl.replace(TRAILING_SLASHES, '')}${PUBLIC_MENU_PATH_PREFIX}/${encodeURIComponent(slug)}`;

// The address as people read it: without the protocol
export const formatMenuUrlLabel = (menuUrl: string): string => menuUrl.replace(URL_PROTOCOL, '');

export const HERO_COPY = {
  menu: {
    pill: 'Tu menú con QR',
    message: 'Comparte tu carta con un QR y mantén tus platos, precios y fotos siempre al día.',
    action: 'Editar mi menú',
  },
} as const;

export const buildModelPillLabel = (modelsCount: number): string =>
  modelsCount === 0 ? 'Aún sin platos en 3D' : `${pluralize(modelsCount, 'plato', 'platos')} en 3D`;

export type StatTone = 'default' | 'danger';
export type StatTileData = { label: string; value: string; caption?: string; tone: StatTone; isCompact?: boolean };

const RATE_FORMAT = new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

// `exchangeRate` is the amount of the main currency per one unit of the secondary one
export const formatExchangeRate = ({ config: { currency, supportedCurrencies, exchangeRate } }: HomeRestaurant): string | null => {
  const secondary = supportedCurrencies.find((supported) => supported !== currency);
  if (!secondary) return null;
  return `1 ${CURRENCY_SYMBOLS[secondary]} = ${CURRENCY_SYMBOLS[currency]} ${RATE_FORMAT.format(exchangeRate)}`;
};

export const buildStatTiles = (stats: HomeStats, restaurant: HomeRestaurant): StatTileData[] => {
  const exchangeRate = formatExchangeRate(restaurant);
  return [
    {
      label: 'Platos visibles',
      value: String(stats.availableDishesCount),
      caption: `de ${pluralize(stats.dishesCount, 'plato', 'platos')}`,
      tone: 'default',
    },
    {
      label: 'Categorías',
      value: String(stats.categoriesCount),
      caption: pluralize(stats.hiddenCategoriesCount, 'oculta', 'ocultas'),
      tone: 'default',
    },
    {
      label: 'Agotados',
      value: String(stats.unavailableDishesCount),
      caption: 'Se ocultan del menú',
      tone: stats.unavailableDishesCount > 0 ? 'danger' : 'default',
    },
    { label: 'Tipo de cambio', value: exchangeRate ?? 'Sin definir', tone: 'default', isCompact: true },
  ];
};

export type AttentionItem = { key: string; icon: IconName; title: string; hint: string; actionLabel: string; href: string };

export const buildAttentionItems = (stats: HomeStats): AttentionItem[] => {
  const items: AttentionItem[] = [];
  if (stats.dishesWithoutImageCount > 0) {
    items.push({
      key: 'without-image',
      icon: 'image-off',
      title: `${pluralize(stats.dishesWithoutImageCount, 'plato', 'platos')} sin foto`,
      hint: 'Los platos con foto se piden más',
      actionLabel: 'Revisar',
      href: MENU_PATH,
    });
  }
  if (stats.unavailableDishesCount > 0) {
    items.push({
      key: 'unavailable',
      icon: 'ban',
      title: `${pluralize(stats.unavailableDishesCount, 'plato agotado', 'platos agotados')}`,
      hint: 'No aparecen en tu menú público',
      actionLabel: 'Reactivar',
      href: MENU_PATH,
    });
  }
  return items;
};

const MINUTE_MS = 60_000;
const RELATIVE_UNITS = [
  { unit: 'day', ms: 24 * 60 * MINUTE_MS },
  { unit: 'hour', ms: 60 * MINUTE_MS },
  { unit: 'minute', ms: MINUTE_MS },
] as const;
const RELATIVE_FORMAT = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const JUST_NOW_LABEL = 'justo ahora';

export const formatRelativeTime = (isoDate: string, now: Date = new Date()): string => {
  const elapsedMs = new Date(isoDate).getTime() - now.getTime();
  const match = RELATIVE_UNITS.find(({ ms }) => Math.abs(elapsedMs) >= ms);
  if (!match) return JUST_NOW_LABEL;
  return RELATIVE_FORMAT.format(Math.round(elapsedMs / match.ms), match.unit);
};

export type HomeScanNotice = HomeSummaryQuery['myDishScanNotices'][number];

export type ScanNoticeItem = {
  key: string;
  dishName: string;
  hint: string;
  isReady: boolean;
  actionLabel: string;
  href: string;
};

export const SCAN_NOTICE_MESSAGES = {
  TITLE: 'Platos en 3D',
  READY_HINT: 'Tu modelo 3D está listo para revisar',
  READY_ACTION: 'Revisar',
  IN_PROGRESS_ACTION: 'Ver',
  readyCount: (count: number) => pluralize(count, 'listo para revisar', 'listos para revisar'),
} as const;

// Ready models first: they wait for the owner; the ones still processing only inform
export const buildScanNoticeItems = (
  notices: readonly HomeScanNotice[],
  buildScanPath: (dishUuid: string) => string,
  getStageLabel: (stage: number) => string,
): ScanNoticeItem[] =>
  [...notices]
    .sort((first, second) => Number(second.status === 'READY') - Number(first.status === 'READY'))
    .map((notice) => {
      const isReady = notice.status === 'READY';
      return {
        key: notice.scanUuid,
        dishName: notice.dishName,
        hint: isReady ? SCAN_NOTICE_MESSAGES.READY_HINT : getStageLabel(notice.stage),
        isReady,
        actionLabel: isReady ? SCAN_NOTICE_MESSAGES.READY_ACTION : SCAN_NOTICE_MESSAGES.IN_PROGRESS_ACTION,
        href: buildScanPath(notice.dishUuid),
      };
    });
