import { describe, expect, it } from "vitest";
import { coordsTemplate, parseCoords, parseCsv, planImport } from "../src/importer/planImport.ts";

const HEADER = "building,room_number,display_name,room_type,capacity_min,capacity_max,equipment,booking_system,canonical_building,is_test_or_defunct";
const csv = (...lines: string[]) => [HEADER, ...lines].join("\n");

describe("parseCsv", () => {
  it("handles quotes, commas inside fields and CRLF", () => {
    const rows = parseCsv('a,b\r\n"x, y","say ""hi"""\r\n');
    expect(rows).toEqual([{ a: "x, y", b: 'say "hi"' }]);
  });
});

describe("planImport", () => {
  const text = csv(
    "Hall,101,Hall 101 Seminar,Classroom,20.0,24.0,Projector; Zoom Room,google_calendar,Invented Hall,False",
    "Hall,102,Hall 102,Classroom,,,,google_calendar,Invented Hall,False",
    "Hall,101,Hall 101 again,Classroom,10.0,10.0,,google_calendar,Invented Hall,False",
    "Lab,,Lab Room X,Lab,8.0,8.0,Monitor,google_calendar,Invented Lab,False",
    "Old,1,Old 1,Classroom,5.0,5.0,,google_calendar,Invented Old,True",
    "Mystery,1,Mystery 1,Classroom,5.0,5.0,,google_calendar,Unknown,False",
  );

  it("maps fields, normalizes equipment, and counts every skip reason", () => {
    const plan = planImport(text);
    expect(plan.rooms).toHaveLength(2);
    expect(plan.rooms[0]).toMatchObject({
      building: "Invented Hall", name: "101", formal_name: "Hall 101 Seminar", capacity: 24,
      equipment: ["projector", "zoom_room"], booking_system: "gcal", on_kass_live: false,
    });
    expect(plan.rooms[1]).toMatchObject({ building: "Invented Lab", name: "Lab Room X", formal_name: null });
    expect(plan.skipped).toEqual({ no_capacity: 1, no_building: 1, duplicate: 1, test_or_defunct: 1 });
    expect(plan.buildings.map((b) => b.name)).toEqual(["Invented Hall", "Invented Lab"]);
  });

  it("keeps rooms with no capacity as unknown (null) when asked", () => {
    const plan = planImport(text, { keepUnknownCapacity: true });
    expect(plan.rooms.find((r) => r.name === "102")?.capacity).toBeNull();
    expect(plan.skipped.no_capacity).toBe(0);
  });

  it("uses a default capacity when asked and can mark rooms on B@B", () => {
    const plan = planImport(text, { defaultCapacity: 10, onBab: true });
    expect(plan.rooms).toHaveLength(3);
    expect(plan.rooms.find((r) => r.name === "102")?.capacity).toBe(10);
    expect(plan.rooms.every((r) => r.on_kass_live)).toBe(true);
    expect(plan.skipped.no_capacity).toBe(0);
  });
});

describe("building coordinates", () => {
  it("parses valid rows and ignores blank or out-of-range ones", () => {
    const rows = parseCoords('building,lat,lng\nInvented Hall,41.8,-71.4\nBlank Hall,,\nBad Hall,200,10\n"Quoted, Hall",41.9,-71.5\n');
    expect(rows).toEqual([
      { name: "Invented Hall", lat: 41.8, lng: -71.4 },
      { name: "Quoted, Hall", lat: 41.9, lng: -71.5 },
    ]);
  });

  it("writes a template that round-trips to nothing until filled in", () => {
    const plan = planImport(csv("Hall,101,Hall 101,Classroom,20.0,20.0,,google_calendar,Invented Hall,False"));
    const tpl = coordsTemplate(plan);
    expect(tpl).toBe('building,lat,lng\n"Invented Hall",,\n');
    expect(parseCoords(tpl)).toEqual([]);
  });
});
