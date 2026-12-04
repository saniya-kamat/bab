import { describe, it, expect } from "vitest";
import {
  recommendNextRooms,
  capacityScore,
  equipmentScore,
  proximityScore,
  distanceMeters,
  type RoomCandidate,
  type RecommendInput,
} from "../src/recommender/recommend.ts";
import { WEIGHTS } from "../src/recommender/config.ts";

// ---------- made-up rooms (never real ones) ----------
const ALL_ROLES = ["student", "org_leader", "faculty_staff", "admin"] as const;
const HERE = { lat: 41.827, lng: -71.403 }; // "Mock Hall"
const FAR = { lat: 41.8255, lng: -71.3995 }; // "Fake Science Center", ~330m away

// quick room builder so each test only spells out what it cares about
function room(id: string, over: Partial<RoomCandidate> = {}): RoomCandidate {
  return {
    id,
    name: id.toUpperCase(),
    capacity: 20,
    equipment: [],
    location: HERE,
    allowedRoles: [...ALL_ROLES],
    available: true,
    ...over,
  };
}

// base request: a student, group of 10, no extras
function input(candidates: RoomCandidate[], over: Partial<RecommendInput> = {}): RecommendInput {
  return { role: "student", groupSize: 10, candidates, ...over };
}

const ids = (recs: { roomId: string }[]) => recs.map((r) => r.roomId);

// ---------- config ----------
describe("config", () => {
  it("weights add up to 1", () => {
    const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 10);
  });
});

// ---------- individual signals ----------
describe("capacityScore", () => {
  it("is 1 when the room fits exactly (boundary)", () => {
    expect(capacityScore(30, 30)).toBe(1);
  });
  it("is 0 when the room is one seat too small (boundary)", () => {
    expect(capacityScore(31, 30)).toBe(0);
  });
  it("shrinks for oversized rooms", () => {
    expect(capacityScore(30, 400)).toBeCloseTo(0.075);
  });
  it("gives unknown capacity a middling 0.5", () => {
    expect(capacityScore(30, null)).toBe(0.5);
  });
});

describe("equipmentScore", () => {
  it("is 1 when nothing was asked for", () => {
    expect(equipmentScore([], ["projector"])).toBe(1);
  });
  it("is jaccard overlap / union", () => {
    // wanted {projector}, has {projector, whiteboard} -> 1/2
    expect(equipmentScore(["projector"], ["projector", "whiteboard"])).toBe(0.5);
  });
  it("is 0 with no overlap", () => {
    expect(equipmentScore(["projector"], ["whiteboard"])).toBe(0);
  });
  it("ignores case", () => {
    expect(equipmentScore(["Projector"], ["projector"])).toBe(1);
  });
});

describe("proximityScore", () => {
  it("is 1 at distance 0", () => {
    expect(proximityScore(HERE, HERE)).toBe(1);
  });
  it("drops off with distance (~330m -> ~0.33)", () => {
    const d = distanceMeters(HERE, FAR);
    expect(d).toBeGreaterThan(250);
    expect(d).toBeLessThan(400);
    expect(proximityScore(HERE, FAR)).toBeCloseTo(Math.exp(-d / 300));
  });
  it("is 0 when we don't know where you are or where the room is", () => {
    expect(proximityScore(null, HERE)).toBe(0);
    expect(proximityScore(HERE, null)).toBe(0);
  });
});

// ---------- recommendNextRooms ----------
describe("recommendNextRooms", () => {
  it("returns [] when there are no candidates", () => {
    expect(recommendNextRooms(input([]))).toEqual([]);
  });

  it("returns [] when every room is filtered out", () => {
    const recs = recommendNextRooms(input([room("a", { available: false }), room("b", { capacity: 2 })]));
    expect(recs).toEqual([]);
  });

  it("excludes unavailable rooms", () => {
    const recs = recommendNextRooms(input([room("busy", { available: false }), room("free")]));
    expect(ids(recs)).toEqual(["free"]);
  });

  it("keeps a room at exactly group size but drops one seat under (capacity boundary)", () => {
    const recs = recommendNextRooms(input([room("exact", { capacity: 10 }), room("tiny", { capacity: 9 })]));
    expect(ids(recs)).toEqual(["exact"]);
  });

  it("keeps unknown-capacity rooms but ranks a known good fit above them", () => {
    const recs = recommendNextRooms(input([room("mystery", { capacity: null }), room("fits", { capacity: 10 })]));
    expect(ids(recs)).toEqual(["fits", "mystery"]); // 1.0 fit beats 0.5 "might fit"
  });

  it("excludes rooms the user's role can't book", () => {
    const recs = recommendNextRooms(
      input([room("staffonly", { allowedRoles: ["faculty_staff", "admin"] }), room("open")]),
    );
    expect(ids(recs)).toEqual(["open"]);
  });

  it("lets faculty see the staff-only room", () => {
    const recs = recommendNextRooms(
      input([room("staffonly", { allowedRoles: ["faculty_staff", "admin"] })], { role: "faculty_staff" }),
    );
    expect(ids(recs)).toEqual(["staffonly"]);
  });

  it("returns at most k (default 3)", () => {
    const many = ["a", "b", "c", "d", "e"].map((id) => room(id));
    expect(recommendNextRooms(input(many))).toHaveLength(3);
    expect(recommendNextRooms(input(many, { k: 1 }))).toHaveLength(1);
    expect(recommendNextRooms(input(many, { k: 0 }))).toEqual([]);
  });

  it("cold start (no history) still ranks by fit/equipment/distance", () => {
    const recs = recommendNextRooms(
      input(
        [
          room("huge", { capacity: 400, location: FAR }), // fits but way too big + far
          room("snug", { capacity: 12, equipment: ["projector"] }), // right size, close, has projector
        ],
        { wantedEquipment: ["projector"], near: HERE },
      ),
    );
    expect(ids(recs)).toEqual(["snug", "huge"]);
    expect(recs[0].parts.cobooking).toBe(0); // no history = zeros, not NaN
    expect(recs[0].parts.personal).toBe(0);
  });

  it("co-booking history can lift an otherwise-tied room to the top", () => {
    const recs = recommendNextRooms(input([room("a"), room("b")], { cobookingCounts: { b: 5 } }));
    expect(ids(recs)).toEqual(["b", "a"]);
    expect(recs[0].parts.cobooking).toBe(1); // normalized by the max
  });

  it("personal history counts too, but less than co-booking", () => {
    const recs = recommendNextRooms(
      input([room("mine"), room("popular")], { personalCounts: { mine: 9 }, cobookingCounts: { popular: 9 } }),
    );
    expect(ids(recs)).toEqual(["popular", "mine"]); // 0.25 beats 0.10
  });

  it("breaks exact ties by name so the order is deterministic", () => {
    const recs = recommendNextRooms(input([room("c"), room("a"), room("b")]));
    expect(ids(recs)).toEqual(["a", "b", "c"]);
    // same input again -> same answer
    expect(ids(recommendNextRooms(input([room("b"), room("c"), room("a")])))).toEqual(["a", "b", "c"]);
  });

  it("score is the weighted sum of its parts", () => {
    const [rec] = recommendNextRooms(
      input([room("x", { capacity: 20, equipment: ["projector"] })], {
        wantedEquipment: ["projector"],
        near: HERE,
        cobookingCounts: { x: 1 },
        personalCounts: { x: 1 },
      }),
    );
    // capacity 10/20 = 0.5, everything else 1
    const expected = 0.2 * 0.5 + 0.2 + 0.25 + 0.25 + 0.1;
    expect(rec.score).toBeCloseTo(expected);
  });
});
