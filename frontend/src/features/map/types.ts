/**
 * Minimal row shapes used by the map feature.
 * When Person A commits the generated Supabase types (frontend/src/types/),
 * you can swap these for the generated ones. Field names match the database.
 */
export interface Building {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  campus_area: string | null;
}

export interface Room {
  id: string;
  building_id: string;
  name: string;
  formal_name: string | null;
  capacity: number | null; // null = unknown
  accessible: boolean;
  equipment: string[];
  approval_policy: "auto_approve" | "single_approver";
  /** The flag was `on_kass_live` in the first migration and is `on_bab` after the rename. Both are read. */
  on_bab?: boolean;
  on_kass_live?: boolean;
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface BuildingSummary {
  building: Building;
  /** Rooms in this building that are free in the chosen time window. */
  availableCount: number;
  /** All rooms in this building (free or busy). Used for the pin color. */
  totalCount: number;
  /** Rooms in this building the signed-in user has saved (free or busy). */
  savedCount: number;
  /** null when the building has no coordinates (it is listed but not drawn on the map). */
  coords: { lat: number; lng: number } | null;
}

export const isOnPlatform = (room: Room): boolean => room.on_bab ?? room.on_kass_live ?? true;
