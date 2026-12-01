// Counting Farm content: what each activity can ask, and the prompts built from it.
// Everything here is pure (an rng is passed in) so every prompt can be checked by tests.
export const NUMBER_CAPS = [10, 20, 50, 100];
// Numbers past 20 still join one at a time, only once the earlier ones are steady; the grown-up can lower this.
export const DEFAULT_CAP = 100;
export const FARM_KINDS = ['feed', 'numeral', 'compare', 'add', 'take', 'pattern', 'shape'];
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

export function addPrompt(key, rng = Math.random) {
  const [a, b] = splitOp(key);
  return { a, b, answer: a + b, choices: numberChoices(a + b, 3, 0, SUM_LIMIT, rng) };
}

export function takePrompt(key, rng = Math.random) {
  const [a, b] = splitOp(key);
  return { a, b, answer: a - b, choices: numberChoices(a - b, 3, 0, SUM_LIMIT, rng) };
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
