import type { Building, Room } from "./types";

// Invented data only (no real rooms).
export const buildings: Building[] = [
  { id: "b1", name: "Mock Hall", lat: 41.827, lng: -71.403, campus_area: "Mock East" },
  { id: "b2", name: "Fake Science Center", lat: 41.8255, lng: -71.3995, campus_area: "Mock West" },
  { id: "b3", name: "No-Coords Annex", lat: null, lng: null, campus_area: null },
];

const room = (id: string, building_id: string, name: string, extra: Partial<Room> = {}): Room => ({
  id,
  building_id,
  name,
  formal_name: null,
  capacity: 20,
  accessible: false,
  equipment: [],
  approval_policy: "auto_approve",
  on_bab: true,
  ...extra,
});

export const rooms: Room[] = [
  room("r1", "b1", "MOCK AUD", { capacity: 400, equipment: ["projector"], approval_policy: "single_approver" }),
  room("r2", "b1", "MOCK 101", { capacity: 30, accessible: true, equipment: ["projector", "whiteboard"] }),
  room("r3", "b2", "FAKE LAB", { capacity: 24, on_bab: false }),
  room("r4", "b2", "TINY 4", { capacity: 4 }),
  room("r5", "b3", "ANNEX 1"),
];
