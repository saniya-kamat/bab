import { describe, expect, it } from "vitest";
import { makeMockHistories, MOCK_CANDIDATES } from "../src/mocks/histories.ts";
import { buildInput, eligibleRooms, evaluate, leaveLastOutCases, nearestRanker, popularRanker, randomRanker, recommenderRanker } from "../src/recommender/evaluate.ts";
import { recommendNextRooms } from "../src/recommender/recommend.ts";

const events = makeMockHistories();

describe("mock histories", () => {
  it("has 40 users with 5 to 15 bookings each, reproducibly", () => {
    const counts = new Map<string, number>();
    for (const e of events) counts.set(e.userId, (counts.get(e.userId) ?? 0) + 1);
    expect(counts.size).toBe(40);
    expect([...counts.values()].every((c) => c >= 5 && c <= 15)).toBe(true);
    expect(makeMockHistories()).toEqual(events);
  });

  it("only books rooms that are bookable on B@B and that fit the group", () => {
    const byId = new Map(MOCK_CANDIDATES.map((c) => [c.id, c]));
    expect(events.every((e) => byId.has(e.roomId) && (byId.get(e.roomId)!.capacity ?? 0) >= e.groupSize)).toBe(true);
  });

  it("the 25 mock rooms give 23 bookable candidates", () => {
    expect(MOCK_CANDIDATES).toHaveLength(23);
  });
});

describe("evaluation", () => {
  it("buildInput computes co-booking only from other users and personal counts from this user", () => {
    const ctx = { userId: "mock-user-01", lastRoomId: events[0].roomId, groupSize: 2, history: events };
    const input = buildInput(MOCK_CANDIDATES, ctx);
    const mine = events.filter((e) => e.userId === "mock-user-01");
    expect(Object.values(input.personalCounts!).reduce((a, b) => a + b, 0)).toBe(mine.length);
    expect(input.cobookingCounts![ctx.lastRoomId]).toBeUndefined();
  });

  it("every ranker returns only eligible rooms", () => {
    const ctx = { userId: "mock-user-01", lastRoomId: events[0].roomId, groupSize: 6, history: events };
    const ok = new Set(eligibleRooms(MOCK_CANDIDATES, 6).map((r) => r.id));
    for (const rank of [recommenderRanker(MOCK_CANDIDATES), randomRanker(MOCK_CANDIDATES), nearestRanker(MOCK_CANDIDATES), popularRanker(MOCK_CANDIDATES)]) {
      const out = rank(ctx);
      expect(out.length).toBe(ok.size);
      expect(out.every((id) => ok.has(id))).toBe(true);
    }
    expect(recommendNextRooms(buildInput(MOCK_CANDIDATES, ctx)).length).toBe(ok.size);
  });

  it("the recommender beats the random and popular baselines on hit@5 and MRR", () => {
    const rec = evaluate(events, recommenderRanker(MOCK_CANDIDATES));
    const rnd = evaluate(events, randomRanker(MOCK_CANDIDATES));
    const pop = evaluate(events, popularRanker(MOCK_CANDIDATES));
    expect(rec.cases).toBe(40);
    for (const base of [rnd, pop]) {
      expect(rec.hit5).toBeGreaterThan(base.hit5);
      expect(rec.mrr).toBeGreaterThan(base.mrr);
    }
  });

  it("hides every user's final booking from every case's history (no leakage)", () => {
    const cases = leaveLastOutCases(events);
    expect(cases).toHaveLength(40);
    const finals = new Map<string, number>();
    for (const e of events) finals.set(e.userId, Math.max(finals.get(e.userId) ?? 0, e.startsAt));
    for (const c of cases) {
      expect(c.history.some((e) => e.startsAt === finals.get(e.userId))).toBe(false);
      expect(c.history.length).toBe(events.length - 40);
    }
  });
});
