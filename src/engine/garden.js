// What the island shows of what she has learned: a bud for each item she has got, a bloom for each she knows.
// Pure, so the mapping from a save to the island can be tested. Nothing here is a count or a score: the island
// only ever gets fuller, and an empty place is never drawn as a gap or a number.
import { grownOf } from './adaptive.js';
import { AKSHAR_ORDER } from '../data/akshar.js';
import { farmOrder, FARM_KINDS } from './numeracy.js';

// Places on the island per play spot. The Sound Garden has one flower for each letter in play; the pond and
// the farm have more items than places, so neighbouring items share a place, which shows the fullest stage of its items.
export const PLACES = { garden: 26, pond: 24, farm: 24 };

const stageOf = (progress, subject, id) => grownOf(progress.subjects[subject]?.items?.[id]);

// `entries` is the ordered list of [subject, id]. Place k holds a run of neighbouring entries and shows the
// highest stage among them, so a place only ever gets fuller.
function places(progress, entries, cap) {
  const count = Math.min(cap, entries.length);
  const out = Array.from({ length: count }, () => 0);
  entries.forEach(([subject, id], i) => {
    const k = entries.length <= cap ? i : Math.floor((i * cap) / entries.length);
    out[k] = Math.max(out[k], stageOf(progress, subject, id));
  });
  return out;
}

// { garden: [0|1|2 ...], pond: [...], farm: [...] }, one number per place, in a fixed order.
export function islandGrowth(progress, { letters, numberCap }) {
  const farm = FARM_KINDS.flatMap((kind) => farmOrder(kind, numberCap).map((id) => [`farm:${kind}`, id]));
  return {
    garden: places(progress, letters.map((id) => ['phonics', id]), PLACES.garden),
    pond: places(progress, AKSHAR_ORDER.map((id) => ['akshar', id]), PLACES.pond),
    farm: places(progress, farm, PLACES.farm),
  };
}
