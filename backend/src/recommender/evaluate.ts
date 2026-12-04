// Leave-last-out evaluation of recommendNextRooms (backend/src/recommender/recommend.ts).
// For each user, hide their final booking, give the model everything else (including other
// users' full histories), and ask: is the hidden room in the top k?
//
// recommendNextRooms is a pure scorer: the caller supplies group size, the last room's location,
// and the co-booking and personal counts. buildInput() below plays the role of the app and the
// co-booking view, computing those from booking history.
import { mulberry32, MOCK_USER_ROLE, type HistoryEvent } from "../mocks/histories.ts";
import {
  distanceMeters,
  isEligible,
  recommendNextRooms,
  type RecommendInput,
  type Recommendation,
  type RoomCandidate,
  type ScoreParts,
} from "./recommend.ts";
import { WEIGHTS } from "./config.ts";

export interface Metrics { hit1: number; hit3: number; hit5: number; mrr: number; cases: number }

export interface RankContext {
  userId: string;
  lastRoomId: string;
  groupSize: number;
  history: HistoryEvent[]; // everything except the held-out booking
}

/** Returns room ids, best first. Only rooms eligible for the request are ranked. */
export type Ranker = (ctx: RankContext) => string[];

/** Same hard filters the recommender applies, so baselines compete on the same candidate set. */
export const eligibleRooms = (candidates: RoomCandidate[], groupSize: number): RoomCandidate[] =>
  candidates.filter((r) => isEligible(r, MOCK_USER_ROLE, groupSize)); // shared with recommend.ts so they never drift

export function buildInput(candidates: RoomCandidate[], ctx: RankContext): RecommendInput {
  const last = candidates.find((c) => c.id === ctx.lastRoomId);

  const personalCounts: Record<string, number> = {};
  for (const e of ctx.history) if (e.userId === ctx.userId) personalCounts[e.roomId] = (personalCounts[e.roomId] ?? 0) + 1;

  // co-booking: for each room R, how many OTHER people booked both the user's last room and R
  const roomsByUser = new Map<string, Set<string>>();
  for (const e of ctx.history) {
    if (e.userId === ctx.userId) continue;
    const s = roomsByUser.get(e.userId) ?? new Set<string>();
    s.add(e.roomId);
    roomsByUser.set(e.userId, s);
  }
  const cobookingCounts: Record<string, number> = {};
  for (const rooms of roomsByUser.values()) {
    if (!rooms.has(ctx.lastRoomId)) continue;
    for (const id of rooms) if (id !== ctx.lastRoomId) cobookingCounts[id] = (cobookingCounts[id] ?? 0) + 1;
  }

  return {
    role: MOCK_USER_ROLE,
    groupSize: ctx.groupSize,
    near: last?.location ?? null,
    candidates,
    personalCounts,
    cobookingCounts,
    k: candidates.length,
  };
}

/** One leave-last-out test case: predict `target` given the user's previous room. */
export interface EvalCase extends RankContext {
  target: string;
}

/**
 * Hides EVERY user's final booking (not just the one being predicted), so no final booking
 * can leak into co-booking counts or personal history for any case.
 */
export function leaveLastOutCases(events: HistoryEvent[]): EvalCase[] {
  const byUser = new Map<string, HistoryEvent[]>();
  for (const e of [...events].sort((a, b) => a.startsAt - b.startsAt)) {
    byUser.set(e.userId, [...(byUser.get(e.userId) ?? []), e]);
  }
  const finals = new Set<HistoryEvent>();
  for (const list of byUser.values()) if (list.length >= 2) finals.add(list[list.length - 1]);
  const history = events.filter((e) => !finals.has(e));
  const cases: EvalCase[] = [];
  for (const [userId, list] of byUser) {
    if (list.length < 2) continue;
    cases.push({
      userId,
      lastRoomId: list[list.length - 2].roomId,
      groupSize: list[list.length - 1].groupSize,
      target: list[list.length - 1].roomId,
      history,
    });
  }
  return cases.sort((a, b) => a.userId.localeCompare(b.userId));
}

export function evaluateCases(cases: EvalCase[], rank: Ranker): Metrics {
  let hit1 = 0, hit3 = 0, hit5 = 0, rr = 0;
  for (const c of cases) {
    const idx = rank(c).indexOf(c.target);
    if (idx >= 0) {
      if (idx < 1) hit1++;
      if (idx < 3) hit3++;
      if (idx < 5) hit5++;
      rr += 1 / (idx + 1);
    }
  }
  const n = cases.length;
  return { hit1: hit1 / n, hit3: hit3 / n, hit5: hit5 / n, mrr: rr / n, cases: n };
}

export const evaluate = (events: HistoryEvent[], rank: Ranker): Metrics =>
  evaluateCases(leaveLastOutCases(events), rank);

type Weights = Record<keyof ScoreParts, number>;

/** Re-scores the recommender's own per-signal parts with different weights (for ablations). */
export const rescore = (recs: Recommendation[], w: Weights): Recommendation[] =>
  recs
    .map((r) => ({
      ...r,
      score: w.capacity * r.parts.capacity + w.equipment * r.parts.equipment + w.proximity * r.parts.proximity +
        w.cobooking * r.parts.cobooking + w.personal * r.parts.personal,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.roomId.localeCompare(b.roomId));

export const recommenderRanker = (candidates: RoomCandidate[], weights: Weights = WEIGHTS): Ranker =>
  (ctx) => rescore(recommendNextRooms(buildInput(candidates, ctx)), weights).map((r) => r.roomId);

export const randomRanker = (candidates: RoomCandidate[], seed = 7): Ranker => {
  const rand = mulberry32(seed);
  return (ctx) => {
    const ids = eligibleRooms(candidates, ctx.groupSize).map((r) => r.id).sort();
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids;
  };
};

/** Closest rooms to the previous one. The previous room is at distance 0, so a repeat ranks first. */
export const nearestRanker = (candidates: RoomCandidate[]): Ranker => (ctx) => {
  const last = candidates.find((c) => c.id === ctx.lastRoomId)?.location ?? null;
  const d = (r: RoomCandidate) => (last && r.location ? distanceMeters(last, r.location) : Infinity);
  return eligibleRooms(candidates, ctx.groupSize).sort((a, b) => d(a) - d(b) || a.id.localeCompare(b.id)).map((r) => r.id);
};

export const popularRanker = (candidates: RoomCandidate[]): Ranker => (ctx) => {
  const count = new Map<string, number>();
  for (const e of ctx.history) count.set(e.roomId, (count.get(e.roomId) ?? 0) + 1);
  return eligibleRooms(candidates, ctx.groupSize)
    .sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.id.localeCompare(b.id))
    .map((r) => r.id);
};
