// Counting Farm content: what each activity can ask, and the prompts built from it.
// Everything here is pure (an rng is passed in) so every prompt can be checked by tests.
export const NUMBER_CAPS = [10, 20, 50, 100];
// Numbers past 20 still join one at a time, only once the earlier ones are steady; the grown-up can lower this.
export const DEFAULT_CAP = 100;
export const FARM_KINDS = ['feed', 'numeral', 'compare', 'add', 'take', 'pattern', 'shape'];
// The rungs that open after the first seven games, UKG first and then Class 1 (NIPUN Bharat's Class 1 goals:
// count to 20, numbers to 99, add and take away within 20, count in 2s, 5s and 10s).
export const LADDER_FARM_KINDS = ['neighbours', 'same', 'length', 'picture', 'addten', 'tens', 'skip'];
export const LADDER_LIMIT = 20; // before, after, between and add or take away to 20
export const SKIP_STEPS = [2, 5, 10];
export const MAX_GROUP = 20; // groups of things are only drawn up to 20
export const SUM_LIMIT = 9; // adding and taking away stay within 9
export const PATTERN_KINDS = ['ab', 'aab', 'abb', 'abc', 'aabb'];
export const SHAPE_KINDS = ['circle', 'square', 'triangle', 'rectangle'];
export const BEADS = ['🔴', '🔵', '🟡', '🟢', '🟣', '🟠'];

const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];
export function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// The items a subject can introduce, easiest first.
export function farmOrder(kind, cap = DEFAULT_CAP) {
  switch (kind) {
    case 'feed': return range(1, Math.min(cap, MAX_GROUP));
    case 'numeral': return [...range(1, Math.min(9, cap)), ...range(10, cap)];
    case 'compare': return range(2, 9);
    case 'add': {
      const keys = [];
      for (let sum = 2; sum <= SUM_LIMIT; sum++) for (let a = 1; a < sum; a++) keys.push(`${a}+${sum - a}`);
      return keys;
    }
    case 'take': {
      const keys = [];
      for (let a = 2; a <= SUM_LIMIT; a++) for (let b = 1; b < a; b++) keys.push(`${a}-${b}`);
      for (let a = 1; a <= SUM_LIMIT; a++) keys.push(`${a}-${a}`); // nothing left comes last
      return keys;
    }
    case 'pattern': return PATTERN_KINDS.slice();
    case 'shape': return SHAPE_KINDS.slice();
    case 'neighbours': {
      const top = Math.min(cap, LADDER_LIMIT);
      const keys = [];
      for (let n = 1; n < top; n++) {
        keys.push(`after:${n}`, `before:${n + 1}`);
        if (n >= 2) keys.push(`between:${n}`);
      }
      return keys;
    }
    case 'same': return range(2, 9);
    case 'length': return LENGTH_KINDS.slice();
    case 'picture': return SHAPE_KINDS.slice();
    case 'addten': {
      const keys = [];
      for (let sum = 10; sum <= LADDER_LIMIT; sum++) {
        const pairs = range(Math.ceil(sum / 2), Math.min(10, sum - 1)).map((a) => [a, sum - a]);
        pairs.forEach(([a, b]) => keys.push(`${a}+${b}`));
        pairs.forEach(([a, b]) => keys.push(`${sum}-${a === b ? a : b}`));
      }
      return [...new Set(keys)];
    }
    case 'tens': return range(11, Math.min(99, Math.max(cap, LADDER_LIMIT)));
    case 'skip': return SKIP_STEPS.flatMap((step) => range(3, 10).map((k) => `${step}:${k}`));
    default: throw new Error(`unknown farm activity ${kind}`);
  }
}

export const splitOp = (key) => key.split(/[+-]/).map(Number);

// Distinct numerals that include the answer, mostly near it so choosing needs counting, not luck.
export function numberChoices(answer, count, lo, hi, rng = Math.random) {
  const all = range(lo, hi).filter((n) => n !== answer);
  const near = shuffled(all.filter((n) => Math.abs(n - answer) <= 2), rng);
  const far = shuffled(all.filter((n) => Math.abs(n - answer) > 2), rng);
  return shuffled([answer, ...[...near, ...far].slice(0, count - 1)], rng);
}

// More or less: two groups, never equal. `id` is the larger count.
export function comparePrompt(larger, rng = Math.random) {
  const smaller = 1 + Math.floor(rng() * (larger - 1));
  const ask = rng() < 0.5 ? 'more' : 'fewer';
  const largerSide = rng() < 0.5 ? 'left' : 'right';
  const smallerSide = largerSide === 'left' ? 'right' : 'left';
  const counts = { [largerSide]: larger, [smallerSide]: smaller };
  return { ask, counts, target: ask === 'more' ? largerSide : smallerSide };
}

export function addPrompt(key, rng = Math.random, limit = SUM_LIMIT) {
  const [a, b] = splitOp(key);
  return { a, b, answer: a + b, choices: numberChoices(a + b, 3, 0, limit, rng) };
}

export function takePrompt(key, rng = Math.random, limit = SUM_LIMIT) {
  const [a, b] = splitOp(key);
  return { a, b, answer: a - b, choices: numberChoices(a - b, 3, 0, limit, rng) };
}

// A bead pattern with two full repeats showing, so the next bead is certain.
export function patternPrompt(kind, rng = Math.random) {
  const colours = shuffled(BEADS, rng);
  const unit = [...kind].map((ch) => colours['abc'.indexOf(ch)]);
  const length = unit.length * 2 + Math.floor(rng() * unit.length);
  const seq = Array.from({ length }, (_, i) => unit[i % unit.length]);
  const answer = unit[length % unit.length];
  const others = shuffled(colours.filter((c) => c !== answer), rng);
  const inPattern = others.filter((c) => unit.includes(c));
  const wrong = [...inPattern, ...others.filter((c) => !inPattern.includes(c))].slice(0, 2);
  return { seq, answer, choices: shuffled([answer, ...wrong], rng) };
}

// A shape hunt: six tiles, 2 or 3 of them the target shape, any size and any turn.
export function shapePrompt(target, introduced, rng = Math.random) {
  const others = introduced.filter((k) => k !== target);
  const pool = others.length ? others : SHAPE_KINDS.filter((k) => k !== target);
  const hits = 2 + Math.floor(rng() * 2);
  const kinds = shuffled([...Array(hits).fill(target), ...Array.from({ length: 6 - hits }, () => pickOne(pool, rng))], rng);
  const tiles = kinds.map((kind, i) => ({ id: `s${i}`, kind, turn: Math.floor(rng() * 360), scale: 0.62 + rng() * 0.38 }));
  return { tiles, targets: tiles.filter((t) => t.kind === target).map((t) => t.id) };
}

// ---- the rungs after the first seven games ----------------------------------------------------------------

export const LENGTH_KINDS = ['long', 'short', 'tall', 'low'];
const BAR_LENGTHS = [0.3, 0.5, 0.7, 0.9];

// The number before, after or between: "before:8" asks for 7 and shows "? 8"; "between:8" asks for 8 and shows "7 ? 9".
export function neighbourPrompt(key, rng = Math.random) {
  const [ask, n] = key.split(':');
  const at = Number(n);
  const answer = ask === 'before' ? at - 1 : ask === 'after' ? at + 1 : at;
  const shown = ask === 'before' ? ['?', at] : ask === 'after' ? [at, '?'] : [at - 1, '?', at + 1];
  return { ask, at, answer, shown, choices: numberChoices(answer, 3, 1, LADDER_LIMIT, rng) };
}

// Three groups, one with as many as the group above; the others are close, so she has to count.
export function samePrompt(n, rng = Math.random) {
  const near = shuffled(range(1, 9).filter((x) => x !== n && Math.abs(x - n) <= 2), rng);
  const far = shuffled(range(1, 9).filter((x) => x !== n && Math.abs(x - n) > 2), rng);
  return { answer: n, counts: shuffled([n, ...[...near, ...far].slice(0, 2)], rng) };
}

// Three ribbons or towers whose sizes differ by at least 0.2, so the biggest is never in doubt.
export function barPrompt(kind, rng = Math.random) {
  const lens = shuffled(BAR_LENGTHS, rng).slice(0, 3);
  const want = kind === 'long' || kind === 'tall' ? Math.max(...lens) : Math.min(...lens);
  return { vertical: kind === 'tall' || kind === 'low', ask: kind, bars: lens.map((len, i) => ({ id: `bar${i}`, len })), answer: `bar${lens.indexOf(want)}` };
}

// Everyday things that show a shape. The target shape appears once; the others come from two other shapes.
export const SHAPE_OBJECTS = {
  circle: ['⚽', '🏀', '🪙', '🍪'],
  square: ['🪟', '🧇', '🔲', '🧊'],
  triangle: ['⛺', '🍕', '⚠️', '🔺'],
  rectangle: ['🚪', '📱', '📕', '🪧'],
};
export function picturePrompt(kind, rng = Math.random) {
  const answer = pickOne(SHAPE_OBJECTS[kind], rng);
  const others = shuffled(SHAPE_KINDS.filter((k) => k !== kind), rng).slice(0, 2).map((k) => pickOne(SHAPE_OBJECTS[k], rng));
  return { answer, choices: shuffled([answer, ...others], rng) };
}

// Tens and ones: "34" is three bundles of ten and four ones. One choice has the digits swapped (43), the
// mix-up a child makes, so she has to look at the bundles.
export function tensPrompt(n, rng = Math.random) {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const swapped = ones * 10 + tens;
  const others = [];
  if (swapped >= 10 && swapped !== n) others.push(swapped);
  for (const x of shuffled([n + 10, n - 10, n + 1, n - 1], rng)) if (others.length < 2 && x >= 10 && x <= 99 && x !== n && !others.includes(x)) others.push(x);
  return { tens, ones, answer: n, choices: shuffled([n, ...others], rng) };
}

// Counting in jumps: "5:4" shows 5, 10, 15 and asks for 20. The slips offered are counting on by one and
// jumping twice.
export function skipPrompt(key, rng = Math.random) {
  const [step, k] = key.split(':').map(Number);
  const answer = step * k;
  const shown = range(Math.max(1, k - 3), k - 1).map((i) => step * i);
  const last = shown.at(-1);
  const others = [last + 1, answer + step, answer - 1].filter((x, i, all) => x !== answer && all.indexOf(x) === i && x >= 1 && x <= 100);
  return { step, answer, shown, choices: shuffled([answer, ...others.slice(0, 2)], rng) };
}
