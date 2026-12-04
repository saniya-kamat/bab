// Writes an INVENTED importer input into data/private/ (gitignored), in the same column layout as the
// real cleaned room list, so the importer can be tested end to end before touching real data.
//   npx tsx scripts/make-mock-private-csv.ts
//   npx tsx scripts/import-private-rooms.ts --file data/private/mock_import_test.csv            # dry run
//   npx tsx scripts/import-private-rooms.ts --file data/private/mock_import_test.csv --apply    # needs .env.private (local keys)
// Rooms use made-up buildings so they never collide with the mock seed rooms.
import { mkdirSync, writeFileSync } from "node:fs";

const HEADER =
  "building,room_number,display_name,room_type,capacity_min,capacity_max,equipment,phone_ext,booking_system,timezone,needs_review,review_note,resource_email,internal_id,raw_name,canonical_building,is_test_or_defunct";
// building, room number, display name, capacity, equipment, canonical building, test/defunct
const rows: [string, string, string, string, string, string, string][] = [
  ["Importer Test Hall", "101", "Importer Test Hall 101", "30", "Projector; Whiteboard", "Importer Test Hall", "False"],
  ["Importer Test Hall", "102", "Importer Test Hall 102", "12", "Zoom Room", "Importer Test Hall", "False"],
  ["Importer Test Hall", "103", "Importer Test Hall 103", "", "Monitor", "Importer Test Hall", "False"], // no capacity
  ["Importer Test Hall", "101", "Importer Test Hall 101 (copy)", "30", "", "Importer Test Hall", "False"], // duplicate
  ["Zephyr Lab Building", "", "Zephyr Lab Seminar Room", "18", "Telephone", "Zephyr Lab Building", "False"], // no room number
  ["Zephyr Lab Building", "B1", "Zephyr Lab B1", "6", "", "Zephyr Lab Building", "False"],
  ["Old Annex", "1", "Old Annex 1", "5", "", "Old Annex", "True"], // test or defunct
  ["Somewhere", "9", "Somewhere 9", "5", "", "Unknown", "False"], // unknown building
];
const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const line = ([b, num, name, cap, eq, canon, dead]: (typeof rows)[number]) =>
  [b, num, name, "Classroom", cap, cap, eq, "", "google_calendar", "America/New_York", "False", "", "", "", name, canon, dead].map(q).join(",");

mkdirSync("data/private", { recursive: true });
writeFileSync("data/private/mock_import_test.csv", [HEADER, ...rows.map(line)].join("\n") + "\n");
writeFileSync("data/private/building_coords.csv", 'building,lat,lng\nImporter Test Hall,41.8301,-71.4001\nZephyr Lab Building,41.8312,-71.3992\n');
console.log("wrote data/private/mock_import_test.csv and data/private/building_coords.csv (both gitignored, all invented)");
