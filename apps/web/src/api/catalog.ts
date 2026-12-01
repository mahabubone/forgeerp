import { api } from './client';
import type { Unit, UnitConversion } from './types';

/**
 * The conversions endpoint is scoped to a single source unit. Fetching each
 * unit's list gives the UI a complete view without guessing any conversion.
 */
export async function fetchAllConversions(units: readonly Unit[]): Promise<UnitConversion[]> {
  const lists = await Promise.all(
    units.map((unit) => api.get<UnitConversion[]>(`/units/${encodeURIComponent(unit.id)}/conversions`)),
  );
  return lists.flat();
}
