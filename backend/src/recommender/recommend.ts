// recommender core: pure function, no db / network, so it's easy to unit test
// score = 0.20·capacity + 0.20·equipment + 0.25·proximity + 0.25·cobooking + 0.10·personal

import { WEIGHTS, PROXIMITY_SCALE_M, DEFAULT_TOP_K, UNKNOWN_CAPACITY_SCORE } from "./config.ts";

// same roles as the user_role enum in the db
export type Role = "student" | "org_leader" | "faculty_staff" | "admin";

export type LatLng = { lat: number; lng: number };

// one room we *could* recommend (frontend/backend builds these from search_rooms output)
export type RoomCandidate = {
  id: string;
  name: string;
  capacity: number | null; // null = unknown (some real rooms don't list one)
  equipment: string[];
  location: LatLng | null; // null if we don't know where the building is
  allowedRoles: Role[];
  available: boolean; // free for the requested time slot
};

export type RecommendInput = {
  role: Role; // who's asking (rooms that don't allow this role get dropped)
  groupSize: number; // how many people
  wantedEquipment?: string[]; // e.g. ["projector"]
  near?: LatLng | null; // where they are / their last room; null = don't care
  candidates: RoomCandidate[];
  // roomId -> how many distinct people co-booked it with the user's last room (from the co-booking view)
  cobookingCounts?: Record<string, number>;
  // roomId -> how many times this user has booked it before
  personalCounts?: Record<string, number>;
  k?: number; // how many to return
};

// per-signal breakdown so the UI can say *why* a room got picked
export type ScoreParts = {
  capacity: number;
  equipment: number;
  proximity: number;
  cobooking: number;
  personal: number;
};

export type Recommendation = { roomId: string; name: string; score: number; parts: ScoreParts };

// ---------- the individual signals (each returns 0..1) ----------

// 1 = perfect fit, shrinks as the room gets oversized (30 people in a 400-seat aud ≈ 0.075)
export function capacityScore(groupSize: number, capacity: number | null): number {
  if (capacity === null) return UNKNOWN_CAPACITY_SCORE; // unknown = "might fit"
  if (capacity < groupSize) return 0; // too small (we filter these out anyway)
  return groupSize / capacity;
}

// jaccard = |overlap| / |union|. if you didn't ask for anything, every room is equally fine (1)
export function equipmentScore(wanted: string[], has: string[]): number {
  if (wanted.length === 0) return 1;
  const a = new Set(wanted.map((s) => s.toLowerCase()));
  const b = new Set(has.map((s) => s.toLowerCase()));
  let overlap = 0;
  for (const x of a) if (b.has(x)) overlap++;
  const union = new Set([...a, ...b]).size;
  return overlap / union;
}

// straight-line distance in meters between two lat/lngs (haversine formula)
export function distanceMeters(p: LatLng, q: LatLng): number {
  const R = 6371000; // earth radius in m
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(q.lat - p.lat);
  const dLng = toRad(q.lng - p.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(p.lat)) * Math.cos(toRad(q.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// exp(-d/300): 1 when you're right there, ~0.37 at 300m, ~0.14 at 600m.
// no "near" point or unknown building = 0 for everyone, so it just doesn't affect the ranking
export function proximityScore(near: LatLng | null | undefined, room: LatLng | null): number {
  if (!near || !room) return 0;
  return Math.exp(-distanceMeters(near, room) / PROXIMITY_SCALE_M);
}

// turns raw counts into 0..1 by dividing by the biggest count among the candidates.
// no history at all (cold start) = all zeros, ranking falls back to the other signals
function normalizeCounts(ids: string[], counts: Record<string, number> = {}): Map<string, number> {
  const max = Math.max(0, ...ids.map((id) => counts[id] ?? 0));
  return new Map(ids.map((id) => [id, max > 0 ? (counts[id] ?? 0) / max : 0]));
}

// hard filters: must be free, must allow your role, must fit everyone (unknown capacity gets the benefit of the doubt)
export function isEligible(r: RoomCandidate, role: Role, groupSize: number): boolean {
  return r.available && r.allowedRoles.includes(role) && (r.capacity === null || r.capacity >= groupSize);
}

// ---------- main entry ----------

export function recommendNextRooms(input: RecommendInput): Recommendation[] {
  const k = input.k ?? DEFAULT_TOP_K;
  const wanted = input.wantedEquipment ?? [];

  // hard filters first (see isEligible)
  const eligible = input.candidates.filter((r) => isEligible(r, input.role, input.groupSize));
  if (eligible.length === 0 || k <= 0) return [];

  const ids = eligible.map((r) => r.id);
  const cob = normalizeCounts(ids, input.cobookingCounts);
  const pers = normalizeCounts(ids, input.personalCounts);

  const scored = eligible.map((r): Recommendation => {
    const parts: ScoreParts = {
      capacity: capacityScore(input.groupSize, r.capacity),
      equipment: equipmentScore(wanted, r.equipment),
      proximity: proximityScore(input.near, r.location),
      cobooking: cob.get(r.id) ?? 0,
      personal: pers.get(r.id) ?? 0,
    };
    // weighted sum of the parts using the config weights
    const score =
      WEIGHTS.capacity * parts.capacity +
      WEIGHTS.equipment * parts.equipment +
      WEIGHTS.proximity * parts.proximity +
      WEIGHTS.cobooking * parts.cobooking +
      WEIGHTS.personal * parts.personal;
    return { roomId: r.id, name: r.name, score, parts };
  });

  // highest score first; ties broken by name then id so the order never changes run to run
  scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.roomId.localeCompare(b.roomId));
  return scored.slice(0, k);
}
