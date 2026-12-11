// Invented booking histories for the recommender: 40 users, 5 to 15 bookings each.
// Patterns are PLANTED on purpose (habit chains, noise) so the evaluation has something to find.
// That makes the evaluation a pipeline check, not evidence about real users.
import { MOCK_BUILDINGS, MOCK_ROOMS } from "./rooms.fixtures.ts";
import type { Role, RoomCandidate } from "../recommender/recommend.ts";

export interface HistoryEvent {
  userId: string;
  roomId: string;
  startsAt: number; // epoch ms
  groupSize: number;
}

/** Small seeded PRNG (mulberry32) so every run produces identical data. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buildingById = new Map(MOCK_BUILDINGS.map((b) => [b.id, b]));

/** Rooms the recommender may consider: only rooms that are bookable on B@B (on_kass_live). */
export const MOCK_CANDIDATES: RoomCandidate[] = MOCK_ROOMS.filter((r) => r.on_kass_live).map((r) => {
  const b = buildingById.get(r.building_id)!;
  return {
    id: r.id,
    name: `${b.name} ${r.name}`,
    capacity: r.capacity,
    equipment: r.equipment,
    location: { lat: b.lat, lng: b.lng },
    allowedRoles: r.allowed_roles as Role[],
    available: true,
  };
});

export const MOCK_USER_ROLE: Role = "student";

const roomId = (n: number) => MOCK_ROOMS[n - 1].id;

/** Habit chains by room number (all open to students). A user mostly walks one chain, in order. */
const CHAINS: number[][] = [
  [13, 14, 15, 16], // library study spaces
  [5, 6, 7],        // student commons
  [20, 21, 24],     // engineering and rehearsal
  [1, 2, 3],        // hartwell classrooms
  [9, 10, 11],      // science center
  [17, 18, 25],     // arts
];

export interface MockHistoryOptions {
  users?: number;
  seed?: number;
  /** Probability that a booking follows the user's habit chain; the rest is noise. */
  chainStrength?: number;
}

export function makeMockHistories(opts: MockHistoryOptions = {}): HistoryEvent[] {
  const rand = mulberry32(opts.seed ?? 32);
  const users = opts.users ?? 40;
  const strength = opts.chainStrength ?? 0.7;
  const day = 86_400_000;
  const start = Date.UTC(2026, 8, 1);
  const out: HistoryEvent[] = [];

  for (let u = 0; u < users; u++) {
    const chain = CHAINS[u % CHAINS.length];
    const minChainCap = Math.min(...chain.map((n) => MOCK_ROOMS[n - 1].capacity));
    const groupSize = Math.min(minChainCap, 2 + Math.floor(rand() * 7)); // 2..8, always fits the user's chain
    // noise rooms must allow the role and fit the group, like a real booking would
    const noisePool = MOCK_CANDIDATES.filter((c) => c.allowedRoles.includes(MOCK_USER_ROLE) && (c.capacity ?? 0) >= groupSize); // unknown capacity never counts as fitting here
    const count = 5 + Math.floor(rand() * 11); // 5..15
    let pos = Math.floor(rand() * chain.length);
    let t = start + Math.floor(rand() * 20) * day;
    for (let i = 0; i < count; i++) {
      let id: string;
      if (rand() < strength) {
        id = roomId(chain[pos % chain.length]);
        pos++;
      } else {
        id = noisePool[Math.floor(rand() * noisePool.length)].id;
      }
      out.push({ userId: `mock-user-${String(u + 1).padStart(2, "0")}`, roomId: id, startsAt: t, groupSize });
      t += (1 + Math.floor(rand() * 6)) * day + Math.floor(rand() * 8) * 3_600_000;
    }
  }
  return out;
}
