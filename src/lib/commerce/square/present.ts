import type { SquareCatalogObject } from './types.ts';

/** Square objects can be scoped to locations. */
export function isPresentAt(obj: SquareCatalogObject, locationId: string): boolean {
  if (obj.is_deleted) return false;
  if (obj.absent_at_location_ids?.includes(locationId)) return false;
  if (obj.present_at_all_locations === false) return !!obj.present_at_location_ids?.includes(locationId);
  return true; // Square's default is present at all locations
}
