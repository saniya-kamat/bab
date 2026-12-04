// Pure planning step of the private room importer: CSV text in, buildings and rooms to upsert out.
// No file access and no database here, so it can be tested with invented rows.
// Never logs row contents; callers only get counts.

export interface PlannedBuilding {
  name: string;
}

export interface PlannedRoom {
  building: string;
  name: string;
  formal_name: string | null;
  capacity: number | null; // null = unknown (only with keepUnknownCapacity)
  equipment: string[];
  booking_system: "gcal" | "25live" | "form" | "other";
  on_kass_live: boolean;
}

export interface ImportPlan {
  buildings: PlannedBuilding[];
  rooms: PlannedRoom[];
  skipped: { no_capacity: number; no_building: number; duplicate: number; test_or_defunct: number };
}

export interface PlanOptions {
  /** Used for rooms with no capacity in the source. Omit to skip those rooms. */
  defaultCapacity?: number;
  /** Import rooms with no capacity as capacity null ("unknown") instead of skipping them. Ignored if defaultCapacity is set. */
  keepUnknownCapacity?: boolean;
  /** Mark imported rooms as bookable on B@B (column on_kass_live). Default false. */
  onBab?: boolean;
}

/** Small RFC 4180 parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const toSystem = (s: string): PlannedRoom["booking_system"] =>
  s === "google_calendar" ? "gcal" : s === "25live" ? "25live" : s === "form" ? "form" : "other";

const toEquipment = (s: string): string[] =>
  s.split(";").map((x) => x.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")).filter(Boolean);

export function planImport(csvText: string, opts: PlanOptions = {}): ImportPlan {
  const skipped = { no_capacity: 0, no_building: 0, duplicate: 0, test_or_defunct: 0 };
  const seen = new Set<string>();
  const buildings = new Set<string>();
  const rooms: PlannedRoom[] = [];

  for (const r of parseCsv(csvText)) {
    if (r.is_test_or_defunct === "True") { skipped.test_or_defunct++; continue; }
    const building = (r.canonical_building ?? "").trim();
    if (!building || building.toLowerCase() === "unknown") { skipped.no_building++; continue; }
    const name = (r.room_number || r.display_name || "").trim();
    if (!name) { skipped.no_building++; continue; }
    const cap = Math.round(Number(r.capacity_max || r.capacity_min));
    const known = Number.isFinite(cap) && cap > 0 ? cap : opts.defaultCapacity;
    // no capacity: keep as unknown (null) if asked, otherwise skip like before
    if (!known && !opts.keepUnknownCapacity) { skipped.no_capacity++; continue; }
    const capacity = known ?? null;
    const key = `${building}\u0000${name}`;
    if (seen.has(key)) { skipped.duplicate++; continue; }
    seen.add(key);
    buildings.add(building);
    rooms.push({
      building,
      name,
      formal_name: r.display_name && r.display_name !== name ? r.display_name : null,
      capacity,
      equipment: toEquipment(r.equipment ?? ""),
      booking_system: toSystem(r.booking_system ?? ""),
      on_kass_live: opts.onBab ?? false,
    });
  }
  return { buildings: [...buildings].sort().map((name) => ({ name })), rooms, skipped };
}

export interface BuildingCoords { name: string; lat: number; lng: number }

/** Reads data/private/building_coords.csv (columns: building,lat,lng). Rows without valid numbers are ignored. */
export function parseCoords(csvText: string): BuildingCoords[] {
  const out: BuildingCoords[] = [];
  for (const r of parseCsv(csvText)) {
    const lat = Number(r.lat);
    const lng = Number(r.lng);
    if (!r.building?.trim() || r.lat === "" || r.lng === "" || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    out.push({ name: r.building.trim(), lat, lng });
  }
  return out;
}

/** A blank template (building,lat,lng) listing every building in the plan, to fill in by hand. */
export const coordsTemplate = (plan: ImportPlan): string =>
  ["building,lat,lng", ...plan.buildings.map((b) => `"${b.name.replace(/"/g, '""')}",,`)].join("\n") + "\n";
