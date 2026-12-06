import type { Building, BuildingSummary, Room } from "../types";

/** One summary per building (sorted by name) with available and saved room counts. */
export function summarizeBuildings(
  buildings: Building[],
  rooms: Room[],
  availableIds: ReadonlySet<string>,
  savedIds: ReadonlySet<string>,
): BuildingSummary[] {
  const available = new Map<string, number>();
  const saved = new Map<string, number>();
  const total = new Map<string, number>();
  for (const room of rooms) {
    total.set(room.building_id, (total.get(room.building_id) ?? 0) + 1);
    if (availableIds.has(room.id)) {
      available.set(room.building_id, (available.get(room.building_id) ?? 0) + 1);
    }
    if (savedIds.has(room.id)) {
      saved.set(room.building_id, (saved.get(room.building_id) ?? 0) + 1);
    }
  }
  return [...buildings]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((building) => ({
      building,
      availableCount: available.get(building.id) ?? 0,
      totalCount: total.get(building.id) ?? 0,
      savedCount: saved.get(building.id) ?? 0,
      coords:
        building.lat !== null && building.lng !== null
          ? { lat: building.lat, lng: building.lng }
          : null,
    }));
}

/** Rooms free in the window, optionally limited to one building. Sorted by name. */
export function availableRoomsIn(
  rooms: Room[],
  availableIds: ReadonlySet<string>,
  buildingId: string | null,
): Room[] {
  return rooms
    .filter((r) => availableIds.has(r.id) && (buildingId === null || r.building_id === buildingId))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The user's saved rooms (free or busy). Sorted by name. */
export function savedRoomsList(rooms: Room[], savedIds: ReadonlySet<string>): Room[] {
  return rooms.filter((r) => savedIds.has(r.id)).sort((a, b) => a.name.localeCompare(b.name));
}
