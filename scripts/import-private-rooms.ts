// Imports the real (private) room list into the database. The CSV stays in data/private/ and never
// gets committed. Prints counts only, never room names.
//
//   npx tsx scripts/import-private-rooms.ts                      # dry run (default): prints the plan counts
//   npx tsx scripts/import-private-rooms.ts --apply              # writes to the database
//   npx tsx scripts/import-private-rooms.ts --write-coords-template   # writes data/private/building_coords_template.csv
//   options: --file data/private/brown_rooms_active.csv  --default-capacity 10  --keep-unknown-capacity  --on-bab
//   Building coordinates: fill in data/private/building_coords.csv (building,lat,lng). --apply sets them.
//
// Needs a gitignored file .env.private at the repo root:
//   SUPABASE_URL=http://127.0.0.1:54321            (local) or your project URL
//   SUPABASE_SERVICE_ROLE_KEY=...                  (service role key, never the anon key)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { coordsTemplate, parseCoords, planImport } from "../backend/src/importer/planImport.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const file = value("--file") ?? "data/private/brown_rooms_active.csv";
const defaultCapacity = value("--default-capacity") ? Number(value("--default-capacity")) : undefined;
const apply = flag("--apply");

if (!file.startsWith("data/private/") && !file.includes("/data/private/")) {
  console.error("refusing to read a file outside data/private/");
  process.exit(1);
}
if (!existsSync(file)) { console.error(`missing ${file}`); process.exit(1); }

const plan = planImport(readFileSync(file, "utf8"), {
  defaultCapacity,
  keepUnknownCapacity: flag("--keep-unknown-capacity"), // rooms with no capacity come in as "unknown"
  onBab: flag("--on-bab"),
});
console.log(`plan: ${plan.buildings.length} buildings, ${plan.rooms.length} rooms`);
console.log(`skipped: ${JSON.stringify(plan.skipped)}`);

if (flag("--write-coords-template")) {
  writeFileSync("data/private/building_coords_template.csv", coordsTemplate(plan));
  console.log("wrote data/private/building_coords_template.csv (fill in lat and lng, then save it as building_coords.csv)");
}
const COORDS_FILE = "data/private/building_coords.csv";
const coords = existsSync(COORDS_FILE) ? parseCoords(readFileSync(COORDS_FILE, "utf8")) : [];
console.log(`building coordinates: ${coords.length} of ${plan.buildings.length} buildings have lat/lng in building_coords.csv`);


function loadEnv(path: string): Record<string, string> {
  if (!existsSync(path)) { console.error(`missing ${path}`); process.exit(1); }
  return Object.fromEntries(
    readFileSync(path, "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
  );
}
async function main() {
  if (!apply) { console.log("dry run only. add --apply to write."); return; }
  const env = loadEnv(".env.private");
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) { console.error("set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.private"); process.exit(1); }

  const { createClient } = await import("@supabase/supabase-js"); // only needed with --apply
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const countRooms = async () => (await db.from("rooms").select("*", { count: "exact", head: true })).count ?? 0;
  const roomsBefore = await countRooms();
  const { error: bErr } = await db.from("buildings").upsert(plan.buildings, { onConflict: "name", ignoreDuplicates: true });
  if (bErr) { console.error(`buildings failed: ${bErr.message}`); process.exit(1); }

  const { data: bRows, error: lookupErr } = await db.from("buildings").select("id,name");
  if (lookupErr || !bRows) { console.error(`building lookup failed: ${lookupErr?.message}`); process.exit(1); }
  const idByName = new Map(bRows.map((b) => [b.name as string, b.id as string]));

  const rows = plan.rooms.map((r) => ({
    building_id: idByName.get(r.building)!,
    name: r.name,
    formal_name: r.formal_name,
    capacity: r.capacity,
    equipment: r.equipment,
    booking_system: r.booking_system,
    on_kass_live: r.on_kass_live,
  }));
  let written = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from("rooms").upsert(rows.slice(i, i + 200), { onConflict: "building_id,name", ignoreDuplicates: true });
    if (error) { console.error(`rooms failed at batch ${i / 200}: ${error.message}`); process.exit(1); }
    written += Math.min(200, rows.length - i);
  }
  let coordsSet = 0;
  for (const c of coords) {
    if (!idByName.has(c.name)) continue; // only buildings that exist; names must match exactly
    const { error } = await db.from("buildings").update({ lat: c.lat, lng: c.lng }).eq("name", c.name);
    if (error) { console.error(`coordinates failed: ${error.message}`); process.exit(1); }
    coordsSet++;
  }
  const roomsAfter = await countRooms();
  console.log(`applied: ${plan.buildings.length} buildings, ${roomsAfter - roomsBefore} new rooms of ${written} planned (the rest already existed and were left untouched)`);
  console.log(`coordinates set on ${coordsSet} buildings`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : "import failed"); process.exit(1); });
