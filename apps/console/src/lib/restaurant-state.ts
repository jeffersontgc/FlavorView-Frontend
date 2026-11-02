import type { RestaurantStatus } from '../../graphql/generated/graphql';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';
export type RestaurantStateLabel = { label: string; tone: BadgeTone };

const STATE_LABELS = {
  ACTIVE: 'Activo',
  DEACTIVATED_BY_ROOT: 'Desactivado por el root',
  OWNER_REMOVED: 'Owner dado de baja',
} as const;
const REASON_SEPARATOR = ' · ';

// A restaurant is active only when the root flag and the owner-driven status both say so
export const getRestaurantStateLabel = ({
  config: { isActive },
  status,
}: {
  config: { isActive: boolean };
  status: RestaurantStatus;
}): RestaurantStateLabel => {
  const isOwnerRemoved = status === 'INACTIVE';
  if (isActive && !isOwnerRemoved) return { label: STATE_LABELS.ACTIVE, tone: 'success' };
  if (!isActive && !isOwnerRemoved) return { label: STATE_LABELS.DEACTIVATED_BY_ROOT, tone: 'warning' };
  if (isActive) return { label: STATE_LABELS.OWNER_REMOVED, tone: 'danger' };
  return { label: [STATE_LABELS.DEACTIVATED_BY_ROOT, STATE_LABELS.OWNER_REMOVED].join(REASON_SEPARATOR), tone: 'danger' };
};
