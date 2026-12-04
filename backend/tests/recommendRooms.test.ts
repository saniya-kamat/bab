import { describe, expect, it } from "vitest";
import { recommendNextRooms, type RoomCandidate as BackendCandidate } from "../src/recommender/recommend.ts";
import { WEIGHTS as BACKEND_WEIGHTS } from "../src/recommender/config.ts";
import { ROLES, WEIGHTS, recommendRooms, type RoomCandidate } from "../../frontend/src/lib/recommendRooms.ts";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const EQUIP = ["projector", "whiteboard", "screen", "video_conferencing"];

function randomCandidates(r: () => number): RoomCandidate[] {
  return Array.from({ length: 12 }, (_, i) => ({
    id: `room-${i}`,
    name: `Room ${String.fromCharCode(65 + i)}`,
    capacity: 2 + Math.floor(r() * 120),
    equipment: EQUIP.filter(() => r() > 0.55),
    location: r() > 0.15 ? { lat: 41.826 + (r() - 0.5) * 0.01, lng: -71.403 + (r() - 0.5) * 0.01 } : null,
    allowedRoles: ROLES.filter(() => r() > 0.3).concat("admin"),
    available: r() > 0.2,
  }));
}

describe("frontend recommendRooms matches the backend recommender", () => {
  it("uses the same weights", () => {
    expect(WEIGHTS).toEqual(BACKEND_WEIGHTS);
  });

  it("ranks identically on 60 random inputs", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = rng(seed);
      const candidates = randomCandidates(r);
      const counts = (p: number) =>
        Object.fromEntries(candidates.filter(() => r() < p).map((c) => [c.id, 1 + Math.floor(r() * 5)]));
      const input = {
        role: ROLES[Math.floor(r() * ROLES.length)],
        groupSize: 1 + Math.floor(r() * 40),
        wantedEquipment: EQUIP.filter(() => r() > 0.7),
        near: r() > 0.3 ? { lat: 41.826, lng: -71.403 } : null,
        candidates,
        cobookingCounts: counts(0.4),
        personalCounts: counts(0.3),
        k: 5,
      };
      const a = recommendNextRooms({ ...input, candidates: candidates as BackendCandidate[] });
      const b = recommendRooms(input);
      expect(b.map((x) => x.roomId)).toEqual(a.map((x) => x.roomId));
      b.forEach((x, i) => expect(x.score).toBeCloseTo(a[i].score, 9));
    }
  });
});

describe("reasons", () => {
  const base: RoomCandidate = {
    id: "a", name: "Alpha", capacity: 10, equipment: ["projector"],
    location: { lat: 41.828, lng: -71.403 }, allowedRoles: ["student"], available: true,
  };

  it("mentions distance and the building when near is set", () => {
    const [top] = recommendRooms({
      role: "student", groupSize: 8, near: { lat: 41.826, lng: -71.403 }, nearLabel: "Sci Li", candidates: [base],
    });
    expect(top.reasons.some((x) => /^About \d+ m from Sci Li$/.test(x))).toBe(true);
  });

  it("says same building at distance zero", () => {
    const [top] = recommendRooms({
      role: "student", groupSize: 8, near: base.location, nearLabel: "Sci Li", candidates: [base],
    });
    expect(top.reasons).toContain("Same building as Sci Li");
  });

  it("has no distance reason without a near point, and mentions personal history", () => {
    const [top] = recommendRooms({
      role: "student", groupSize: 8, candidates: [base], personalCounts: { a: 3 },
    });
    expect(top.reasons.some((x) => x.includes(" m from "))).toBe(false);
    expect(top.reasons).toContain("You've booked it before");
  });

  it("drops rooms that do not allow the role", () => {
    expect(recommendRooms({ role: "admin", groupSize: 1, candidates: [base] })).toEqual([]);
  });
});
