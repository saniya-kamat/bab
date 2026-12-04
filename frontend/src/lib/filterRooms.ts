// Pure search and filter logic for the Browse page. No React, so it is easy to test.

export interface BrowseRoom {
  id: string;
  name: string;
  formal_name: string | null;
  capacity: number | null; // null = unknown
  accessible: boolean;
  equipment: string[];
  building_name: string;
  on_kass_live: boolean; // legacy column name for "bookable on B@B"
}

export interface RoomFilters {
  query: string;
  minCapacity: number | null;
  accessibleOnly: boolean;
  equipment: string[]; // room must have ALL of these
  building: string | null;
  bookableOnBabOnly: boolean;
  /** Availability window as <input type="datetime-local"> strings. Empty string = not set.
   *  Used for the search_rooms call; filterRooms itself ignores them. */
  availableFrom: string;
  availableTo: string;
}

export const EMPTY_FILTERS: RoomFilters = {
  query: "",
  minCapacity: null,
  accessibleOnly: false,
  equipment: [],
  building: null,
  bookableOnBabOnly: false,
  availableFrom: "",
  availableTo: "",
};

/** Error text for the availability window, or null when it is fine (or unused). */
export function availabilityError(f: Pick<RoomFilters, "availableFrom" | "availableTo">): string | null {
  const { availableFrom: a, availableTo: b } = f;
  if (!a && !b) return null;
  if (!a || !b) return "Enter both a start and an end time, or clear both.";
  if (new Date(b).getTime() <= new Date(a).getTime()) return "End time must be after start time.";
  return null;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();

export function filterRooms<T extends BrowseRoom>(rooms: T[], f: RoomFilters): T[] {
  const terms = norm(f.query).split(/\s+/).filter(Boolean);
  return rooms
    .filter((r) => {
      // unknown capacity can't promise it fits, so it drops out once you set a minimum (same as search_rooms)
      if (f.minCapacity !== null && (r.capacity === null || r.capacity < f.minCapacity)) return false;
      if (f.accessibleOnly && !r.accessible) return false;
      if (f.bookableOnBabOnly && !r.on_kass_live) return false;
      if (f.building !== null && r.building_name !== f.building) return false;
      if (!f.equipment.every((e) => r.equipment.includes(e))) return false;
      if (terms.length) {
        const hay = norm(`${r.building_name} ${r.name} ${r.formal_name ?? ""}`);
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    })
    // stable, predictable order: building, then room name with numbers compared as numbers
    .sort(
      (a, b) =>
        a.building_name.localeCompare(b.building_name) ||
        a.name.localeCompare(b.name, undefined, { numeric: true }) ||
        a.id.localeCompare(b.id),
    );
}

export const equipmentOptions = (rooms: BrowseRoom[]): string[] =>
  [...new Set(rooms.flatMap((r) => r.equipment))].sort();

export const buildingOptions = (rooms: BrowseRoom[]): string[] =>
  [...new Set(rooms.map((r) => r.building_name))].sort();

/** Text for the live region. Singular and plural handled, zero gets a hint. */
export function resultSummary(count: number, total: number): string {
  if (count === 0) return "No rooms match. Try removing a filter.";
  const rooms = count === 1 ? "1 room matches" : `${count} rooms match`;
  return count === total ? `${rooms}.` : `${rooms} (of ${total}).`;
}
