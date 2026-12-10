// Rainbow Hill prompts and rules, pure so every round can be checked without a browser (an rng is passed in).
// Fairness (approved plan KILG-47): one clear right answer, answered by a tap with no reading, and a miss that
// colour-blindness could explain is not asked: no round sets red against green, or two lookalike colours, where
// only colour tells the cards apart.
import { shuffled } from './numeracy.js';
import { daysRightCount } from './adaptive.js';
import { OPEN_AFTER, OPEN_DAYS } from './ladder.js';
import { COLOUR_IDS, COLOUR_THINGS, KINDS, KIND_IDS, POSITION_THINGS, POSITION_HOLDERS, POSITIONS, colourById } from '../data/rainbow.js';

const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];

// Colours a child with red-green or blue-purple colour vision may swap: never the only difference in a round.
const LOOKALIKES = [['red', 'green'], ['blue', 'purple'], ['pink', 'purple'], ['brown', 'black'], ['brown', 'orange'], ['red', 'brown'], ['green', 'brown']];
export const looksAlike = (a, b) => LOOKALIKES.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
const apart = (list) => list.every((c, i) => list.slice(i + 1).every((d) => !looksAlike(c, d)));

// The colours she has got (box 1 and up) in one language: the ones Sorting and the hunt may use, so a basket is never
// a colour she has not met.
export const knownColours = (sub) => (sub?.introduced ?? []).filter((id) => (sub.items[id]?.box ?? 0) >= 1);

// The colour hunt wakes once every colour (the first 12 of a longer list) has been right on two different days, the
// frame's rung rule, so it never opens on one lucky streak.
export const huntOpen = (nameSub) => !!nameSub && daysRightCount(nameSub, OPEN_DAYS) >= Math.min(OPEN_AFTER, COLOUR_IDS.length);

// Sorting by colour needs 2 or 3 colours she has got that do not look alike; sorting by kind needs nothing.
// `n` colours of the pool, in its order, none looking like another; null when there are not that many.
function findApart(pool, n, chosen = []) {
  if (chosen.length === n) return chosen;
  for (let i = 0; i < pool.length; i++) {
    const next = [...chosen, pool[i]];
    if (apart(next)) {
      const found = findApart(pool.slice(i + 1), n, next);
      if (found) return found;
    }
  }
  return null;
}
export const sortAllowed = (key, known) => (key.startsWith('colour') ? !!findApart(known, key.endsWith('3') ? 3 : 2) : true);

// Six things to look at; 2 or 3 wear the asked colour, the rest wear other colours. `mixedWith` is the colour she most
// often taps instead of this one, so the pair comes back side by side.
export function huntPrompt(target, rng = Math.random, mixedWith = null) {
  const hits = 2 + Math.floor(rng() * 2);
  const others = COLOUR_IDS.filter((c) => c !== target && !looksAlike(c, target));
  const first = mixedWith && others.includes(mixedWith) ? [mixedWith] : [];
  const colours = [...first, ...shuffled(others.filter((c) => !first.includes(c)), rng)].slice(0, 6 - hits);
  const picks = shuffled(COLOUR_THINGS[target], rng).slice(0, hits).map((icon) => ({ icon, colour: target }));
  // A colour may appear twice among the other things, each time a different thing.
  const spare = shuffled(colours, rng);
  const rest = Array.from({ length: 6 - hits }, (_, i) => {
    const colour = spare[i % spare.length];
    const used = new Set(picks.map((p) => p.icon));
    return { icon: pickOne(COLOUR_THINGS[colour].filter((x) => !used.has(x)), rng), colour };
  });
  const tiles = shuffled([...picks, ...rest], rng).map((t, i) => ({ id: `h${i}`, ...t }));
  return { tiles, targets: tiles.filter((t) => t.colour === target).map((t) => t.id) };
}

// Baskets and the things to put in them. Five things, at least one for every basket, so one right guess cannot clear it.
export const SORT_ITEMS = 5;
export function sortPrompt(key, known, rng = Math.random) {
  const byColour = key.startsWith('colour');
  const baskets = key.endsWith('3') ? 3 : 2;
  let kinds;
  if (byColour) {
    kinds = findApart(shuffled(known, rng), baskets);
    if (!kinds) throw new Error(`sorting by ${key} needs ${baskets} colours that look different`);
  } else {
    kinds = shuffled(KIND_IDS, rng).slice(0, baskets);
  }
  const things = (k) => (byColour ? COLOUR_THINGS[k] : KINDS[k].things);
  const owners = [...kinds, ...Array.from({ length: SORT_ITEMS - baskets }, () => pickOne(kinds, rng))];
  const used = new Set();
  const items = shuffled(owners, rng).map((owner, i) => {
    const icon = pickOne(shuffled(things(owner), rng).filter((x) => !used.has(x)), rng);
    used.add(icon);
    return { id: `i${i}`, icon, basket: `b${kinds.indexOf(owner)}` };
  });
  return {
    items,
    baskets: kinds.map((k, i) => (byColour ? { id: `b${i}`, colour: k, swatch: colourById(k).hex } : { id: `b${i}`, kind: k, icon: KINDS[k].label })),
  };
}

// Odd one out: four cards, three alike in one thing and one different, the answer a card id.
export const SMALL = 0.55; // the odd size, a fraction of the big one; the smallest card stays above 72 px
export function oddPrompt(key, rng = Math.random) {
  const slot = Math.floor(rng() * 4);
  const make = (alike, odd) => Array.from({ length: 4 }, (_, i) => ({ id: `o${i}`, ...(i === slot ? odd(i) : alike(i)) }));
  if (key === 'colour') {
    const ids = shuffled(COLOUR_IDS, rng);
    const a = ids[0];
    const b = ids.find((c) => c !== a && !looksAlike(a, c));
    const sw = (c) => ({ swatch: colourById(c).hex, colour: c });
    return { cards: make(() => sw(a), () => sw(b)), answer: `o${slot}`, key };
  }
  if (key === 'size') {
    const all = KIND_IDS.flatMap((k) => KINDS[k].things);
    const icon = pickOne(all, rng);
    const bigOdd = rng() < 0.5;
    return { cards: make(() => ({ icon, scale: bigOdd ? SMALL : 1 }), () => ({ icon, scale: bigOdd ? 1 : SMALL })), answer: `o${slot}`, key };
  }
  const [ka, kb] = shuffled(KIND_IDS, rng);
  const alike = shuffled(KINDS[ka].things, rng);
  let n = 0;
  return { cards: make(() => ({ icon: alike[n++], scale: 1 }), () => ({ icon: pickOne(KINDS[kb].things, rng), scale: 1 })), answer: `o${slot}`, key };
}

// Where is it: the three pictures are the three positions, so a card id is the position it shows. The two wrong ones
// show the other two positions of the same thing, each in the holder that shows it plainly.
export function wherePrompt(rel, rng = Math.random) {
  const thing = pickOne(POSITION_THINGS, rng);
  const holder = pickOne(POSITION_HOLDERS[rel], rng);
  // "on" fits either holder, so it keeps the asked one; under and behind each have the one holder that shows them.
  const cards = shuffled(POSITIONS, rng).map((p) => ({ id: p, scene: { icon: thing.icon, holder: p === 'on' ? holder : POSITION_HOLDERS[p][0], rel: p } }));
  return { thing: thing.id, holder, rel, cards, answer: rel };
}
