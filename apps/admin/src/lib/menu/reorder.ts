export const MOVE_DIRECTIONS = ['up', 'down'] as const;

export type MoveDirection = (typeof MOVE_DIRECTIONS)[number];

type Sortable = { uuid: string; sortOrder: number };

export type SortOrderUpdate = { uuid: string; sortOrder: number };

const DIRECTION_STEP: Record<MoveDirection, number> = { up: -1, down: 1 };

export const isMoveDirection = (value: string): value is MoveDirection =>
  MOVE_DIRECTIONS.some((direction) => direction === value);

/**
 * The `sortOrder` writes that move one item next to its neighbour. The API has no bulk reorder, so the
 * usual case swaps the two values (two updates). Equal values (ties the API breaks by name) cannot be
 * swapped: then the list is renumbered in its new order and only the items whose value changes are written.
 */
export const planMove = (items: readonly Sortable[], uuid: string, direction: MoveDirection): SortOrderUpdate[] => {
  const index = items.findIndex((item) => item.uuid === uuid);
  const neighbourIndex = index + DIRECTION_STEP[direction];
  const item = items[index];
  const neighbour = items[neighbourIndex];
  if (!item || !neighbour) return [];

  if (item.sortOrder !== neighbour.sortOrder) {
    return [
      { uuid: item.uuid, sortOrder: neighbour.sortOrder },
      { uuid: neighbour.uuid, sortOrder: item.sortOrder },
    ];
  }

  const reordered = [...items];
  reordered[index] = neighbour;
  reordered[neighbourIndex] = item;
  return reordered
    .map((entry, position) => ({ uuid: entry.uuid, sortOrder: position, current: entry.sortOrder }))
    .filter(({ sortOrder, current }) => sortOrder !== current)
    .map(({ uuid: entryUuid, sortOrder }) => ({ uuid: entryUuid, sortOrder }));
};

// Position flags for the up/down buttons of an item of an ordered list
export const getMoveAvailability = (index: number, total: number): { canMoveUp: boolean; canMoveDown: boolean } => ({
  canMoveUp: index > 0,
  canMoveDown: index < total - 1,
});
