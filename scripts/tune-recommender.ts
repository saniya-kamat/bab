// Tunes the recommender weights on a training split and reports on a held-out split.
//   npx tsx scripts/tune-recommender.ts
//
// With only 40 mock users, one split is very noisy, so the whole procedure is repeated over 20
// random 70/30 splits (28 train users, 12 held-out users) and results are averaged.
// recommendNextRooms reads its weights from config.ts, so tuned weights are only printed here.
// Changing config.ts is a team decision.
import { makeMockHistories, mulberry32, MOCK_CANDIDATES } from "../backend/src/mocks/histories.ts";
import {
  buildInput, evaluateCases, leaveLastOutCases, nearestRanker, popularRanker, randomRanker, recommenderRanker,
  type EvalCase,
} from "../backend/src/recommender/evaluate.ts";
import { recommendNextRooms, type Recommendation } from "../backend/src/recommender/recommend.ts";
import { WEIGHTS } from "../backend/src/recommender/config.ts";

type W = [number, number, number, number, number]; // capacity, equipment, proximity, cobooking, personal
const KEYS = ["capacity", "equipment", "proximity", "cobooking", "personal"] as const;
const DEFAULT_W = KEYS.map((k) => WEIGHTS[k]) as W;
const asObj = (w: W) => Object.fromEntries(KEYS.map((k, i) => [k, w[i]])) as Record<(typeof KEYS)[number], number>;

const cases = leaveLastOutCases(makeMockHistories());
const SPLITS = 20;
const TRAIN = Math.round(cases.length * 0.7);

// per-case precomputation: component scores of every eligible room, and where the target sits
interface Prepared { parts: number[][]; tie: number[]; t: number }
const prepared = new Map<string, Prepared>();
for (const c of cases) {
  const recs: Recommendation[] = recommendNextRooms(buildInput(MOCK_CANDIDATES, c));
  const tieOrder = [...recs].sort((a, b) => a.name.localeCompare(b.name) || a.roomId.localeCompare(b.roomId)).map((r) => r.roomId);
  prepared.set(c.userId, {
    parts: recs.map((r) => [r.parts.capacity, r.parts.equipment, r.parts.proximity, r.parts.cobooking, r.parts.personal]),
    tie: recs.map((r) => tieOrder.indexOf(r.roomId)),
    t: recs.findIndex((r) => r.roomId === c.target),
  });
}

/** 0-based rank of the target under weights w, or -1 if the target is not eligible. */
function rankOf(p: Prepared, w: W): number {
  if (p.t < 0) return -1;
  const score = (j: number) => w[0] * p.parts[j][0] + w[1] * p.parts[j][1] + w[2] * p.parts[j][2] + w[3] * p.parts[j][3] + w[4] * p.parts[j][4];
  const st = score(p.t);
  let better = 0;
  for (let j = 0; j < p.parts.length; j++) {
    if (j === p.t) continue;
    const d = score(j) - st;
    if (d > 1e-12 || (Math.abs(d) <= 1e-12 && p.tie[j] < p.tie[p.t])) better++;
  }
  return better;
}

const grid: W[] = [];
for (let a = 0; a <= 20; a++) for (let b = 0; a + b <= 20; b++) for (let c = 0; a + b + c <= 20; c++) for (let d = 0; a + b + c + d <= 20; d++) {
  grid.push([a / 20, b / 20, c / 20, d / 20, (20 - a - b - c - d) / 20]);
}
const l1 = (w: W) => w.reduce((s, x, i) => s + Math.abs(x - DEFAULT_W[i]), 0);

function tune(train: EvalCase[]): W {
  let best = DEFAULT_W, bestHit = -1, bestMrr = -1, bestDist = Infinity;
  for (const w of grid) {
    let hit = 0, mrr = 0;
    for (const c of train) {
      const r = rankOf(prepared.get(c.userId)!, w);
      if (r >= 0) { if (r < 3) hit++; mrr += 1 / (r + 1); }
    }
    const dist = l1(w);
    if (hit > bestHit || (hit === bestHit && (mrr > bestMrr + 1e-12 || (Math.abs(mrr - bestMrr) <= 1e-12 && dist < bestDist)))) {
      best = w; bestHit = hit; bestMrr = mrr; bestDist = dist;
    }
  }
  return best;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const names = ["random", "popular", "nearest (repeat room first)", "recommender, config weights", "recommender, tuned on train"];
const heldOut: number[][] = names.map(() => []);
const trainHit: number[] = [];
const tunedWeights: W[] = [];

for (let s = 0; s < SPLITS; s++) {
  const rand = mulberry32(1000 + s);
  const order = [...cases];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const train = order.slice(0, TRAIN);
  const test = order.slice(TRAIN);
  const w = tune(train);
  tunedWeights.push(w);
  trainHit.push(evaluateCases(train, recommenderRanker(MOCK_CANDIDATES, asObj(w))).hit3);
  const rankers = [
    randomRanker(MOCK_CANDIDATES, 7 + s), popularRanker(MOCK_CANDIDATES), nearestRanker(MOCK_CANDIDATES),
    recommenderRanker(MOCK_CANDIDATES), recommenderRanker(MOCK_CANDIDATES, asObj(w)),
  ];
  rankers.forEach((r, i) => heldOut[i].push(evaluateCases(test, r).hit3));
}

console.log(`${cases.length} users, ${SPLITS} random splits (${TRAIN} train / ${cases.length - TRAIN} held-out), metric: hit rate at 3\n`);
console.log(`${"model".padEnd(34)} ${"held-out hit@3".padStart(16)}`);
names.forEach((n, i) => console.log(`${n.padEnd(34)} ${`${pct(mean(heldOut[i]))} ± ${pct(sd(heldOut[i]))}`.padStart(16)}`));
console.log(`\ntuned weights on the training users: mean train hit@3 = ${pct(mean(trainHit))}`);
console.log(`average tuned weights  ${KEYS.map((k, i) => `${k} ${mean(tunedWeights.map((w) => w[i])).toFixed(2)}`).join("  ")}`);
console.log(`config weights         ${KEYS.map((k, i) => `${k} ${DEFAULT_W[i].toFixed(2)}`).join("  ")}`);

console.log("\nsensitivity on all users: vary one weight, scale the other four proportionally (hit@3)");
const grid2 = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
console.log(`${"weight".padEnd(11)} ${grid2.map((g) => String(g).padStart(6)).join(" ")}`);
KEYS.forEach((key, k) => {
  const row = grid2.map((g) => {
    const rest = 1 - DEFAULT_W[k];
    const w = DEFAULT_W.map((x, i) => (i === k ? g : (x / rest) * (1 - g))) as W;
    return pct(evaluateCases(cases, recommenderRanker(MOCK_CANDIDATES, asObj(w))).hit3).padStart(6);
  });
  console.log(`${key.padEnd(11)} ${row.join(" ")}`);
});
console.log("\nThe mock patterns are planted and only 12 users are held out per split, so differences of a few points are noise.");
