// Makes FAKE busy times for the imported real rooms, so the map/search show some rooms as busy.
// No real reservations, no people: requester is empty and titles are generic ("Class", "Meeting"...).
// Every row is tagged source_id = 'mock-real-…' so re-running replaces them and --delete removes them.
// Prints counts only.
//
//   npx tsx scripts/mock-bookings-real-rooms.ts                     # replace mock bookings (next 7 days)
//   npx tsx scripts/mock-bookings-real-rooms.ts --until 2026-12-22  # replace, from tomorrow through that date
//   npx tsx scripts/mock-bookings-real-rooms.ts --delete            # just remove them
//
// Uses .env.private (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), same as the importer.
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const TAG = "mock-real-";

// how many days of fake bookings: 7 by default, or up to --until YYYY-MM-DD (inclusive)
function daysToCover(): number {
  const i = process.argv.indexOf("--until");
  if (i < 0) return 7;
  const [y, m, d] = (process.argv[i + 1] ?? "").split("-").map(Number);
  const until = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((until.getTime() - today.getTime()) / 86400000);
  if (!Number.isFinite(days) || days < 1) { console.error("--until must be a future date like 2026-12-22"); process.exit(1); }
  return days;
}
const DAYS = daysToCover();
const SHARE_OF_ROOMS = 0.4; // ~40% of real rooms get some bookings
const TITLES = ["Class", "Section", "Meeting", "Event", "Office hours", "Review session"]; // generic on purpose
const TZ_OFFSET = "-05:00"; // Providence in winter (EST). fine for a demo

// tiny seeded random so the same rooms get the same fake schedule every run
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadEnv(path: string): Record<string, string> {
  if (!existsSync(path)) { console.error(`missing ${path}`); process.exit(1); }
  return Object.fromEntries(
    readFileSync(path, "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
  );
}

async function main() {
  const env = loadEnv(".env.private");
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  // clear out the previous run first (only our tagged rows)
  const { count: removed, error: delErr } = await db.from("bookings").delete({ count: "exact" }).like("source_id", `${TAG}%`);
  if (delErr) { console.error(`delete failed: ${delErr.message}`); process.exit(1); }
  console.log(`removed ${removed ?? 0} old mock bookings`);
  if (process.argv.includes("--delete")) return;

  // real rooms = imported ones (the 4 seed mock rooms have an r25_space_id, the importer doesn't set one)
  const { data: rooms, error } = await db.from("rooms").select("id").is("r25_space_id", null).order("id");
  if (error || !rooms) { console.error(`room lookup failed: ${error?.message}`); process.exit(1); }

  const rand = mulberry32(320);
  const today = new Date();
  const rows: Record<string, unknown>[] = [];
  for (const room of rooms) {
    if (rand() > SHARE_OF_ROOMS) continue;
    const taken = new Set<string>(); // "day:hour" slots already used in this room, so nothing overlaps
    // ~1-3 bookings per week, scaled to the window so longer ranges don't look emptier
    const n = 1 + Math.floor(rand() * Math.max(3, Math.round((3 * DAYS) / 7)));
    for (let k = 0; k < n; k++) {
      const day = 1 + Math.floor(rand() * DAYS); // start tomorrow, so nothing is in the past
      const hour = 8 + Math.floor(rand() * 11); // 8am..6pm start
      const len = rand() < 0.6 ? 1 : 2; // 1 or 2 hours
      const slots = Array.from({ length: len }, (_, i) => `${day}:${hour + i}`);
      if (slots.some((s) => taken.has(s))) continue; // skip instead of overlapping
      slots.forEach((s) => taken.add(s));
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + day);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const hh = (h: number) => String(h).padStart(2, "0");
      rows.push({
        room_id: room.id,
        requester_id: null, // nobody: it's a fake "imported" busy block
        title: TITLES[Math.floor(rand() * TITLES.length)],
        starts_at: `${ymd}T${hh(hour)}:00:00${TZ_OFFSET}`,
        ends_at: `${ymd}T${hh(hour + len)}:00:00${TZ_OFFSET}`,
        status: "approved",
        source: "r25", // pretend it came from 25Live, like the real feed eventually will
        source_id: `${TAG}${rows.length}`,
      });
    }
  }

  for (let i = 0; i < rows.length; i += 200) {
    const { error: insErr } = await db.from("bookings").insert(rows.slice(i, i + 200));
    if (insErr) { console.error(`insert failed at batch ${i / 200}: ${insErr.message}`); process.exit(1); }
  }
  const roomsUsed = new Set(rows.map((r) => r.room_id)).size;
  console.log(`added ${rows.length} mock bookings across ${roomsUsed} of ${rooms.length} real rooms (next ${DAYS} days)`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : "failed"); process.exit(1); });
