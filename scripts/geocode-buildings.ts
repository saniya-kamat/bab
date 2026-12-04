// Looks up lat/lng for every building in the PRIVATE coords template using OpenStreetMap (Nominatim).
// Reads  data/private/building_coords_template.csv   (made by import-private-rooms.ts --write-coords-template)
// Writes data/private/building_coords.csv            (building,lat,lng — blank lat/lng = not found, fill by hand)
// Prints counts only, never building names. Both files are gitignored.
//
//   npx tsx scripts/geocode-buildings.ts
//
// Nominatim rules: max 1 request/second and a User-Agent that names the app. https://operations.osmfoundation.org/policies/nominatim/
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "../backend/src/importer/planImport.ts";

const TEMPLATE = "data/private/building_coords_template.csv";
const OUT = "data/private/building_coords.csv";

// only accept hits inside a box around Providence, so "Smith Hall" doesn't land in another state
const VIEWBOX = "-71.45,41.85,-71.36,41.79"; // left,top,right,bottom (lng,lat,lng,lat)
const BROWN = { lat: 41.8268, lng: -71.4025 }; // rough center of campus
const MAX_KM_FROM_CAMPUS = 5; // anything farther is probably the wrong place

if (!existsSync(TEMPLATE)) {
  console.error(`missing ${TEMPLATE}. run: npx tsx scripts/import-private-rooms.ts --file <your csv> --write-coords-template`);
  process.exit(1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;

// straight-line km between two points (good enough for a sanity check)
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// one Nominatim search, restricted to the Providence box. returns null if nothing usable
async function lookup(query: string): Promise<{ lat: number; lng: number } | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q: query, format: "json", limit: "1", viewbox: VIEWBOX, bounded: "1" }).toString();
  const res = await fetch(url, { headers: { "User-Agent": "bab-room-finder-class-project/1.0" } }); // generic app name, no personal info
  if (!res.ok) return null;
  const hits = (await res.json()) as { lat: string; lon: string }[];
  if (!hits.length) return null;
  const p = { lat: Number(hits[0].lat), lng: Number(hits[0].lon) };
  return km(p, BROWN) <= MAX_KM_FROM_CAMPUS ? p : null;
}

async function main() {
  const names = parseCsv(readFileSync(TEMPLATE, "utf8")).map((r) => r.building.trim()).filter(Boolean);
  // keep anything already filled in by hand from a previous run, so re-running never wipes manual fixes
  const existing = new Map<string, string[]>();
  if (existsSync(OUT)) for (const r of parseCsv(readFileSync(OUT, "utf8"))) if (r.lat && r.lng) existing.set(r.building, [r.lat, r.lng]);

  const lines = ["building,lat,lng"];
  let found = 0, kept = 0, missing = 0;
  for (const [i, name] of names.entries()) {
    if (existing.has(name)) {
      const [lat, lng] = existing.get(name)!;
      lines.push(`${csvCell(name)},${lat},${lng}`);
      kept++;
      continue;
    }
    // try the most specific query first, then a looser one
    let hit = await lookup(`${name}, Brown University, Providence, RI`);
    await sleep(1100); // be polite: >1s between requests
    if (!hit) {
      hit = await lookup(`${name}, Providence, RI`);
      await sleep(1100);
    }
    if (hit) { lines.push(`${csvCell(name)},${hit.lat.toFixed(6)},${hit.lng.toFixed(6)}`); found++; }
    else { lines.push(`${csvCell(name)},,`); missing++; }
    if ((i + 1) % 10 === 0) console.log(`…${i + 1}/${names.length}`); // progress, counts only
  }
  writeFileSync(OUT, lines.join("\n") + "\n");
  console.log(`done: ${found} found, ${kept} kept from before, ${missing} not found (blank in ${OUT}, fill those by hand)`);
}

main().catch(() => { console.error("geocoding failed (network?)"); process.exit(1); });
