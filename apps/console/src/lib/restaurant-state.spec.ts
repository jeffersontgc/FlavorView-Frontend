import { describe, expect, it } from 'vitest';
import { getRestaurantStateLabel } from './restaurant-state';

describe('getRestaurantStateLabel', () => {
  it.each([
    [true, 'ACTIVE', 'Activo', 'success'],
    [false, 'ACTIVE', 'Desactivado por el root', 'warning'],
    [true, 'INACTIVE', 'Owner dado de baja', 'danger'],
    [false, 'INACTIVE', 'Desactivado por el root · Owner dado de baja', 'danger'],
  ] as const)('isActive %s with status %s is "%s" (%s)', (isActive, status, label, tone) => {
    expect(getRestaurantStateLabel({ config: { isActive }, status })).toEqual({ label, tone });
  });
});
