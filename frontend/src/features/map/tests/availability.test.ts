import { describe, expect, it } from "vitest";
import { availableRoomsIn, savedRoomsList, summarizeBuildings } from "../lib/availability";
import { buildings, rooms } from "../fixtures";

const available = new Set(["r1", "r2", "r4"]);
const saved = new Set(["r2", "r3"]);

describe("summarizeBuildings", () => {
  const s = summarizeBuildings(buildings, rooms, available, saved);
  const by = (id: string) => s.find((x) => x.building.id === id)!;
  it("counts available rooms per building", () => {
    expect(by("b1").availableCount).toBe(2);
    expect(by("b2").availableCount).toBe(1);
    expect(by("b3").availableCount).toBe(0);
  });
  it("counts saved rooms whether or not they are free", () => {
    expect(by("b1").savedCount).toBe(1);
    expect(by("b2").savedCount).toBe(1); // r3 is saved but busy
  });
  it("sorts by name and leaves coords null when a building has none", () => {
    expect(s.map((x) => x.building.name)).toEqual(["Fake Science Center", "Mock Hall", "No-Coords Annex"]);
    expect(by("b3").coords).toBeNull();
    expect(by("b1").coords).toEqual({ lat: 41.827, lng: -71.403 });
  });
  it("handles no data", () => {
    expect(summarizeBuildings([], [], new Set(), new Set())).toEqual([]);
  });
});

describe("availableRoomsIn", () => {
  it("returns every free room when no building is selected", () => {
    expect(availableRoomsIn(rooms, available, null).map((r) => r.id)).toEqual(["r2", "r1", "r4"].sort((a, b) => rooms.find(r => r.id === a)!.name.localeCompare(rooms.find(r => r.id === b)!.name)));
  });
  it("filters to one building and excludes busy rooms", () => {
    expect(availableRoomsIn(rooms, available, "b2").map((r) => r.id)).toEqual(["r4"]);
    expect(availableRoomsIn(rooms, available, "b3")).toEqual([]);
  });
});

describe("savedRoomsList", () => {
  it("returns saved rooms sorted by name", () => {
    expect(savedRoomsList(rooms, saved).map((r) => r.name)).toEqual(["FAKE LAB", "MOCK 101"]);
  });
});
