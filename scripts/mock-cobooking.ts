// Makes FAKE co-booking history so "Often booked by people who booked your last room" shows up in a demo.
// cobooking_pairs only counts real users (3+ people booking the same two rooms), and the mock-real
// bookings have no requester, so on their own the co-booking score is always 0.
//
// What it does:
//   - finds the demo person's "last room" (same rule the app uses: their furthest-out approved/pending booking)
//   - picks up to 3 other rooms in that building (or the nearest buildings if it's a 1-room building)
//   - makes 4 fake users (bab-demo-cobook-N@brown.edu, no password, can't sign in) who each book all of those rooms
// Every booking is tagged source_id = 'mock-cobook-…'; --delete removes the bookings AND the fake users.
// Prints counts only (no room names).
//
//   npx tsx scripts/mock-cobooking.ts --for someone@brown.edu   # (re)build it around that person's last room
//   npx tsx scripts/mock-cobooking.ts --delete                  # remove everything it made
//
// Uses .env.private (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), same as the other scripts.
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const TAG = "mock-cobook-";
const FAKE_USERS = 4; // has to be >= 3 or cobooking_pairs hides the pairs
const OTHER_ROOMS = 3;
const emailFor = (n: number) => `bab-demo-cobook-${n}@brown.edu`;
const TZ_OFFSET = "-05:00";

function loadEnv(path: string): Record<string, string> {
  if (!existsSync(path)) { console.error(`missing ${path}`); process.exit(1); }
  return Object.fromEntries(
    readFileSync(path, "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
  );
}

function fail(msg: string): never { console.error(msg); process.exit(1); }

// wipe tagged bookings + the fake users from a previous run
async function cleanup(db: SupabaseClient) {
  const { count, error } = await db.from("bookings").delete({ count: "exact" }).like("source_id", `${TAG}%`);
  if (error) fail(`delete bookings failed: ${error.message}`);
  const fakeEmails = new Set(Array.from({ length: FAKE_USERS }, (_, i) => emailFor(i + 1)));
  const { data, error: listErr } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) fail(`list users failed: ${listErr.message}`);
  let usersRemoved = 0;
  for (const u of data.users) {
    if (u.email && fakeEmails.has(u.email)) {
      const { error: e } = await db.auth.admin.deleteUser(u.id);
      if (e) fail(`delete user failed: ${e.message}`);
      usersRemoved++;
    }
  }
  console.log(`removed ${count ?? 0} old co-booking bookings and ${usersRemoved} fake users`);
}

async function main() {
  const env = loadEnv(".env.private");
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  await cleanup(db);
  if (process.argv.includes("--delete")) return;

  const i = process.argv.indexOf("--for");
  const email = (process.argv[i + 1] ?? "").toLowerCase();
  if (i < 0 || !email.includes("@")) fail("pass --for someone@brown.edu (the person demoing)");

  // who's demoing, and what's their "last room" (furthest-out approved/pending booking, like useBookingHistory)
  const { data: prof } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!prof) fail("no B@B account with that email yet. sign in once on the site first");
  const { data: last } = await db.from("bookings").select("room_id").eq("requester_id", prof.id)
    .in("status", ["approved", "pending"]).order("starts_at", { ascending: false }).limit(1).maybeSingle();
  if (!last) fail("that person has no bookings yet. book any room on the site first, then rerun");

  // other bookable rooms, closest first: same building, then nearest buildings
  const { data: rooms, error } = await db.from("rooms")
    .select("id, building_id, on_kass_live, buildings(lat, lng)").eq("on_kass_live", true);
  if (error || !rooms) fail(`room lookup failed: ${error?.message}`);
  type R = { id: string; building_id: string; buildings: { lat: number | null; lng: number | null } | null };
  const all = rooms as unknown as R[];
  const home = all.find((r) => r.id === last.room_id);
  if (!home) fail("their last room isn't bookable on B@B, pick a different room and rerun");
  const dist = (r: R) => {
    if (r.building_id === home.building_id) return -1; // same building always first
    const a = home.buildings, b = r.buildings;
    if (!a?.lat || !a?.lng || !b?.lat || !b?.lng) return Infinity;
    return (a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2; // rough is fine for "nearby"
  };
  const others = all.filter((r) => r.id !== home.id).sort((x, y) => dist(x) - dist(y) || x.id.localeCompare(y.id))
    .slice(0, OTHER_ROOMS);
  const cluster = [home.id, ...others.map((r) => r.id)];

  // fake users: no password, so nobody can sign in as them. the brown.edu trigger makes their profile
  const userIds: string[] = [];
  for (let n = 1; n <= FAKE_USERS; n++) {
    const { data, error: e } = await db.auth.admin.createUser({
      email: emailFor(n), email_confirm: true, user_metadata: { full_name: `Demo Student ${n}` },
    });
    if (e || !data.user) fail(`create user failed: ${e?.message}`);
    userIds.push(data.user.id);
  }

  // each fake user books every room in the cluster, late evening ~2-3 weeks out so it won't clash with anything
  const rows: Record<string, unknown>[] = [];
  const today = new Date();
  userIds.forEach((uid, u) => {
    cluster.forEach((roomId, k) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14 + u);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const hour = 19 + k; // 7pm, 8pm, 9pm, 10pm
      rows.push({
        room_id: roomId, requester_id: uid, title: "Study group", expected_count: 4,
        starts_at: `${ymd}T${hour}:00:00${TZ_OFFSET}`, ends_at: `${ymd}T${hour + 1}:00:00${TZ_OFFSET}`,
        status: "approved", source_id: `${TAG}${rows.length}`, // source stays the default (a B@B booking)
      });
    });
  });
  const { error: insErr } = await db.from("bookings").insert(rows);
  if (insErr) fail(`insert failed: ${insErr.message}`);
  console.log(`added ${FAKE_USERS} fake users and ${rows.length} bookings across ${cluster.length} rooms (1 = their last room)`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : "failed"); process.exit(1); });
