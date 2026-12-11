import { describe, expect, it } from "vitest";
import { MOCK_BUILDINGS, MOCK_ROOMS } from "../src/mocks/rooms.fixtures.ts";
import { availabilityError, EMPTY_FILTERS, buildingOptions, equipmentOptions, filterRooms, resultSummary, type BrowseRoom } from "../../frontend/src/lib/filterRooms.ts";

const nameOf = new Map(MOCK_BUILDINGS.map((b) => [b.id, b.name]));
const rooms: BrowseRoom[] = MOCK_ROOMS.map((r) => ({
  id: r.id, name: r.name, formal_name: r.formal_name, capacity: r.capacity, accessible: r.accessible,
  equipment: r.equipment, building_name: nameOf.get(r.building_id)!, on_kass_live: r.on_kass_live,
}));

describe("filterRooms", () => {
  it("returns everything with empty filters, in building then numeric room order", () => {
    const out = filterRooms(rooms, EMPTY_FILTERS);
    expect(out).toHaveLength(25);
    expect(out[0].building_name).toBe("Hartwell Hall");
    expect(out.filter((r) => r.building_name === "Hartwell Hall").map((r) => r.name)).toEqual(["101", "102", "210", "B04"]);
  });

  it("filters by minimum capacity, including the 400-person and 4-person extremes", () => {
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, minCapacity: 400 }).map((r) => r.name)).toEqual(["Main Auditorium"]);
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, minCapacity: 1 })).toHaveLength(25);
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, minCapacity: 401 })).toHaveLength(0);
  });

  it("requires ALL selected equipment", () => {
    const both = filterRooms(rooms, { ...EMPTY_FILTERS, equipment: ["projector", "microphone"] });
    expect(both.map((r) => r.name).sort()).toEqual(["210", "L100", "Event Hall", "Main Auditorium"].sort());
  });

  it("matches text across building, name and formal name, ignoring case and accents", () => {
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, query: "SALTMARSH auditorium" }).map((r) => r.name)).toContain("Main Auditorium");
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, query: "okafor lecture" }).map((r) => r.name)).toEqual(["L100"]);
  });

  it("handles accessible-only, building, and B@B-only", () => {
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, accessibleOnly: true }).every((r) => r.accessible)).toBe(true);
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, building: "Pemberton Library" })).toHaveLength(4);
    const bab = filterRooms(rooms, { ...EMPTY_FILTERS, bookableOnBabOnly: true });
    expect(bab).toHaveLength(23);
    expect(bab.some((r) => r.name === "Gallery" || r.name === "Conf Room 4")).toBe(false);
  });

  it("treats rooms with no equipment data as matching only when no equipment is required", () => {
    expect(filterRooms(rooms, EMPTY_FILTERS).some((r) => r.equipment.length === 0)).toBe(true);
    expect(filterRooms(rooms, { ...EMPTY_FILTERS, equipment: ["whiteboard"] }).some((r) => r.equipment.length === 0)).toBe(false);
  });

  it("builds option lists and the live-region text", () => {
    expect(buildingOptions(rooms)).toHaveLength(7);
    expect(equipmentOptions(rooms)).toContain("projector");
    expect(resultSummary(0, 25)).toBe("No rooms match. Try removing a filter.");
    expect(resultSummary(1, 25)).toBe("1 room matches (of 25).");
    expect(resultSummary(25, 25)).toBe("25 rooms match.");
  });
});

describe("availabilityError", () => {
  it("is null when unused or valid", () => {
    expect(availabilityError(EMPTY_FILTERS)).toBeNull();
    expect(availabilityError({ availableFrom: "2027-01-05T10:00", availableTo: "2027-01-05T11:00" })).toBeNull();
  });
  it("asks for both times when only one is set", () => {
    expect(availabilityError({ availableFrom: "2027-01-05T10:00", availableTo: "" })).toMatch(/both/);
  });
  it("rejects an end that is not after the start", () => {
    expect(availabilityError({ availableFrom: "2027-01-05T10:00", availableTo: "2027-01-05T10:00" })).toBe("End time must be after start time.");
    expect(availabilityError({ availableFrom: "2027-01-05T11:00", availableTo: "2027-01-05T10:00" })).toBe("End time must be after start time.");
  });
});
