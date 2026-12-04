// Offline evaluation of recommendNextRooms on the mock histories.
//   npx tsx scripts/eval-recommender.ts
import { makeMockHistories, MOCK_CANDIDATES } from "../backend/src/mocks/histories.ts";
import {
  evaluate, nearestRanker, popularRanker, randomRanker, recommenderRanker,
} from "../backend/src/recommender/evaluate.ts";
import { WEIGHTS } from "../backend/src/recommender/config.ts";

const events = makeMockHistories();
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const line = (name: string, m: ReturnType<typeof evaluate>) =>
  `${name.padEnd(34)} ${pct(m.hit1).padStart(7)} ${pct(m.hit3).padStart(7)} ${pct(m.hit5).padStart(7)} ${m.mrr.toFixed(3).padStart(7)}`;

console.log(`${new Set(events.map((e) => e.userId)).size} users, ${events.length} bookings, ${MOCK_CANDIDATES.length} bookable rooms\n`);
console.log(`${"model".padEnd(34)} ${"hit@1".padStart(7)} ${"hit@3".padStart(7)} ${"hit@5".padStart(7)} ${"MRR".padStart(7)}`);
console.log(line("random", evaluate(events, randomRanker(MOCK_CANDIDATES))));
console.log(line("popular", evaluate(events, popularRanker(MOCK_CANDIDATES))));
console.log(line("nearest (repeat room ranks first)", evaluate(events, nearestRanker(MOCK_CANDIDATES))));
console.log(line("recommender (config weights)", evaluate(events, recommenderRanker(MOCK_CANDIDATES))));

console.log("\nweight ablations (one signal set to 0):");
for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
  console.log(line(`  without ${key}`, evaluate(events, recommenderRanker(MOCK_CANDIDATES, { ...WEIGHTS, [key]: 0 }))));
}
console.log("\nEvery user's final booking is hidden from all history, so nothing leaks between users. For tuning and a held-out split, run scripts/tune-recommender.ts.");
console.log("Note: patterns in the mock data are planted, so these numbers check the pipeline, not real-world accuracy.");
