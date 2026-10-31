import { ActionError } from 'astro:actions';
import { describe, expect, it } from 'vitest';
import { getMoveAvailability, isMoveDirection, planMove } from './reorder';
import { MOVE_FAILED_MESSAGE, planListedMove, readMoveDirection, readUuidField } from './studio-actions';

const LIST = [
  { uuid: 'a', sortOrder: 10 },
  { uuid: 'b', sortOrder: 20 },
  { uuid: 'c', sortOrder: 30 },
];

const NOT_FOUND = 'Este plato ya no existe. Recarga la página.';
const OWN_UUID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

const formWith = (fields: Record<string, string>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => formData.append(name, value));
  return formData;
};

const errorOf = (run: () => unknown): ActionError => {
  try {
    run();
  } catch (error) {
    return error as ActionError;
  }
  throw new Error('expected an ActionError');
};

describe('planMove', () => {
  it('swaps the sort orders with the neighbour above', () => {
    expect(planMove(LIST, 'b', 'up')).toEqual([
      { uuid: 'b', sortOrder: 10 },
      { uuid: 'a', sortOrder: 20 },
    ]);
  });

  it('swaps the sort orders with the neighbour below', () => {
    expect(planMove(LIST, 'b', 'down')).toEqual([
      { uuid: 'b', sortOrder: 30 },
      { uuid: 'c', sortOrder: 20 },
    ]);
  });

  it('does nothing at the ends of the list or for an unknown item', () => {
    expect(planMove(LIST, 'a', 'up')).toEqual([]);
    expect(planMove(LIST, 'c', 'down')).toEqual([]);
    expect(planMove(LIST, 'zzz', 'up')).toEqual([]);
  });

  it('renumbers the list when the two items tie, writing only what changes', () => {
    const tied = [
      { uuid: 'a', sortOrder: 0 },
      { uuid: 'b', sortOrder: 0 },
      { uuid: 'c', sortOrder: 0 },
    ];

    expect(planMove(tied, 'b', 'up')).toEqual([
      { uuid: 'a', sortOrder: 1 },
      { uuid: 'c', sortOrder: 2 },
    ]);
  });

  it('ends with the item ahead of its neighbour after a tie is broken', () => {
    const tied = [
      { uuid: 'a', sortOrder: 5 },
      { uuid: 'b', sortOrder: 5 },
    ];
    const updates = planMove(tied, 'b', 'up');
    const finalOrder = tied.map((item) => updates.find(({ uuid }) => uuid === item.uuid) ?? item);

    expect(finalOrder.find(({ uuid }) => uuid === 'b')?.sortOrder).toBeLessThan(finalOrder.find(({ uuid }) => uuid === 'a')?.sortOrder ?? 0);
  });

  it('enables up/down by position', () => {
    expect(getMoveAvailability(0, 3)).toEqual({ canMoveUp: false, canMoveDown: true });
    expect(getMoveAvailability(1, 3)).toEqual({ canMoveUp: true, canMoveDown: true });
    expect(getMoveAvailability(2, 3)).toEqual({ canMoveUp: true, canMoveDown: false });
    expect(getMoveAvailability(0, 1)).toEqual({ canMoveUp: false, canMoveDown: false });
  });
});

describe('planListedMove (cross-owner regression)', () => {
  it('plans the move for an item of the owner own list', () => {
    expect(planListedMove(LIST, 'b', 'up', NOT_FOUND)).toHaveLength(2);
  });

  it("answers NOT_FOUND for another owner's uuid instead of a silent success", () => {
    const error = errorOf(() => planListedMove(LIST, 'someone-elses-dish', 'up', NOT_FOUND));

    expect(error).toBeInstanceOf(ActionError);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe(NOT_FOUND);
  });

  it('answers NOT_FOUND on an empty list too', () => {
    expect(errorOf(() => planListedMove([], 'a', 'down', NOT_FOUND)).code).toBe('NOT_FOUND');
  });

  it('still allows a no-op move at the end of the own list', () => {
    expect(planListedMove(LIST, 'a', 'up', NOT_FOUND)).toEqual([]);
  });
});

describe('form readers', () => {
  it('reads a valid uuid and refuses anything else as not found', () => {
    expect(readUuidField(formWith({ uuid: OWN_UUID }), 'uuid', NOT_FOUND)).toBe(OWN_UUID);
    expect(errorOf(() => readUuidField(formWith({ uuid: '../../etc' }), 'uuid', NOT_FOUND)).code).toBe('NOT_FOUND');
    expect(errorOf(() => readUuidField(formWith({}), 'uuid', NOT_FOUND)).message).toBe(NOT_FOUND);
  });

  it('reads the move direction and refuses an unknown one', () => {
    expect(readMoveDirection(formWith({ direction: 'down' }))).toBe('down');
    expect(errorOf(() => readMoveDirection(formWith({ direction: 'sideways' })))).toMatchObject({ code: 'BAD_REQUEST', message: MOVE_FAILED_MESSAGE });
    expect(isMoveDirection('up')).toBe(true);
    expect(isMoveDirection('UP')).toBe(false);
  });
});
