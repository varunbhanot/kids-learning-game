// Counting Farm prompts. Each builder returns plain data (cards, what Mithu says, how a tap is judged)
// so a prompt can be checked without a browser. Positions are CSS pixels from the top-left of the screen.
import { pickNext } from '../engine/adaptive.js';
import { createRound } from '../engine/round.js';
import { numberWord } from '../data/numbers.js';
import {
  numberChoices, comparePrompt, addPrompt, takePrompt, patternPrompt, shapePrompt, MAX_GROUP,
} from '../engine/numeracy.js';

export const FARM_MENU = [
  { kind: 'feed', label: 'Feed the bunny', icon: '🍌' },
  { kind: 'numeral', label: 'Which number', icon: '🔢' },
  { kind: 'compare', label: 'More or less', icon: '🧺' },
  { kind: 'add', label: 'Ducks come', icon: '🦆' },
  { kind: 'take', label: 'Birds fly', icon: '🐦' },
  { kind: 'pattern', label: 'Beads', icon: '📿' },
  { kind: 'shape', label: 'Shapes', icon: '🔷' },
];
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const FARM_ICONS = ['🍎', '🥕', '🥚', '🍓', '🌽', '🍋'];
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];
const part = (text, lang) => ({ text, lang });

// The next item to practise that the parent's number range still allows.
export function pickTarget(sub, rng, allowed = () => true) {
  for (let i = 0; i < 8; i++) {
    const { id } = pickNext(sub, rng);
    if (allowed(id)) return id;
  }
  return sub.introduced.find(allowed) ?? sub.introduced[0];
}

const place = (w, h) => (x, y, size) => ({ x: x / w - 0.5, y: 0.5 - y / h, size: size / Math.min(w, h) });

// A group of things in rows: ten-frame style up to 10 (rows of 5), two rows of 10 up to 20.
function group(n, icon, { w, h, cx, top, idPrefix = 'g', size = 64 }) {
  const at = place(w, h);
  const cols = n <= 10 ? 5 : 10;
  const cell = Math.min(size + 6, (w * 0.8) / cols);
  const dim = Math.min(size, cell - 4);
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = Math.min(cols, n - r * cols);
    const x = cx + (c - (inRow - 1) / 2) * cell;
    return { id: `${idPrefix}${i}`, icon, bare: true, still: true, at: at(x, top + r * cell, dim) };
  });
}

const numeralCards = (ids) => ids.map((n, i) => ({ id: String(n), text: String(n), petal: PETALS[i % PETALS.length] }));
const sayParts = (script) => script.flatMap((s) => s.say ?? []);
const words = (n, lang) => numberWord(n, lang);

const builders = {
  feed(sub, c) {
    const n = pickTarget(sub, c.rng, (x) => x <= Math.min(c.cap, MAX_GROUP));
    const at = place(c.w, c.h);
    const cols = Math.max(4, Math.min(8, Math.floor((c.w - 40) / 100)));
    const cell = Math.min(100, (c.w - 40) / cols);
    const total = n + 3;
    const rows = Math.ceil(total / cols);
    const trayTop = c.h - 70 - rows * cell + cell / 2;
    const traySpot = (i) => at(c.w / 2 + ((i % cols) - (Math.min(cols, total) - 1) / 2) * cell, trayTop + Math.floor(i / cols) * cell, Math.min(88, cell * 0.92));
    const givenCols = Math.max(3, Math.min(10, Math.floor((c.w * 0.5) / 62)));
    const givenSpot = (i) => at(c.w * 0.4 + (i % givenCols) * 62, 150 + Math.floor(i / givenCols) * 62, 56);
    const cards = [
      { id: 'bunny', icon: '🐰', bare: true, at: at(c.w * 0.2, 215, 150) },
      ...Array.from({ length: total }, (_, i) => ({ id: `b${i}`, icon: '🍌', bare: true, at: traySpot(i) })),
    ];
    const ask = [part(c.T.farm.feed(words(n, c.lang), n), c.lang)];
    const given = [];
    let misses = 0;
    return {
      subjectId: n, target: n, cards, script: [{ say: ask }], parts: ask,
      view: () => ({ need: n, given: given.length, tray: total, misses }),
      tap(id, api) {
        if (id === 'bunny') {
          if (given.length === n) {
            return api.succeed(misses, [part(c.T.farm.feedThanks(words(n, c.lang), n), c.lang)]);
          }
          misses += 1;
          api.world.wiggle('bunny');
          given.splice(0).forEach((b) => api.world.moveCard(b, traySpot(Number(b.slice(1)))));
          if (misses >= 2) for (let i = 0; i < n; i++) api.world.glow(`b${i}`);
          return api.say([part(c.T.tryAgain, c.lang), ...ask]);
        }
        if (id.startsWith('b') && !given.includes(id)) {
          given.push(id);
          api.world.moveCard(id, givenSpot(given.length - 1));
          return api.say([part(words(given.length, c.lang), c.lang)]);
        }
        return undefined;
      },
    };
  },

  numeral(sub, c) {
    const n = pickTarget(sub, c.rng, (x) => x <= c.cap);
    const ids = numberChoices(n, 3, 1, Math.min(c.cap, Math.max(n + 2, 9)), c.rng);
    const withGroup = n <= MAX_GROUP;
    const ask = [part(withGroup ? c.T.farm.howMany : c.T.farm.findNumber(words(n, c.lang)), c.lang)];
    const cards = [...(withGroup ? group(n, pickOne(FARM_ICONS, c.rng), { ...c, cx: c.w / 2, top: 150 }) : []), ...numeralCards(ids)];
    return roundSpec(n, String(n), cards, ids.map(String), ask);
  },

  compare(sub, c) {
    const larger = pickTarget(sub, c.rng);
    const q = comparePrompt(larger, c.rng);
    const icon = pickOne(FARM_ICONS, c.rng);
    const cards = ['left', 'right'].map((side, i) => ({ id: side, icon, count: q.counts[side], petal: PETALS[i * 2] }));
    const ask = [part(q.ask === 'more' ? c.T.farm.more : c.T.farm.fewer, c.lang)];
    return roundSpec(larger, q.target, cards, ['left', 'right'], ask);
  },

  add(sub, c) {
    const key = pickTarget(sub, c.rng);
    const q = addPrompt(key, c.rng);
    const left = group(q.a, '🦆', { ...c, cx: c.w * 0.32, top: 170, idPrefix: 'd' });
    const right = group(q.b, '🦆', { ...c, cx: c.w * 0.68, top: 170, idPrefix: 'e' });
    const here = [part(c.T.farm.ducksHere(words(q.a, c.lang), q.a), c.lang)];
    const join = [part(c.T.farm.ducksJoin(words(q.b, c.lang), q.b), c.lang), part(c.T.farm.ducksNow, c.lang)];
    return roundSpec(key, String(q.answer), [...left, ...numeralCards(q.choices)], q.choices.map(String), [...here, ...join], [
      { say: here }, { add: right }, { say: join },
    ]);
  },

  take(sub, c) {
    const key = pickTarget(sub, c.rng);
    const q = takePrompt(key, c.rng);
    const birds = group(q.a, '🐦', { ...c, cx: c.w / 2, top: 170, idPrefix: 'v' });
    const here = [part(c.T.farm.birdsHere(words(q.a, c.lang), q.a), c.lang)];
    const go = [part(c.T.farm.birdsGo(words(q.b, c.lang), q.b), c.lang)];
    const left = [part(c.T.farm.birdsLeft, c.lang)];
    const flying = birds.slice(q.a - q.b).map((b) => b.id);
    return roundSpec(key, String(q.answer), [...birds, ...numeralCards(q.choices)], q.choices.map(String), [...here, ...go, ...left], [
      { say: here }, { say: go }, { away: flying }, { say: left },
    ]);
  },

  pattern(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = patternPrompt(kind, c.rng);
    const at = place(c.w, c.h);
    const n = q.seq.length + 1;
    const size = Math.min(76, (c.w - 100) / n);
    const x = (i) => c.w / 2 + (i - (n - 1) / 2) * (size + 6);
    const beads = q.seq.map((b, i) => ({ id: `p${i}`, icon: b, bare: true, still: true, at: at(x(i), 190, size) }));
    const slot = { id: 'slot', icon: '❔', bare: true, still: true, at: at(x(q.seq.length), 190, size) };
    const choices = q.choices.map((b, i) => ({ id: b, icon: b, petal: PETALS[i % PETALS.length] }));
    const ask = [part(c.T.farm.pattern, c.lang)];
    return roundSpec(kind, q.answer, [...beads, slot, ...choices], q.choices, ask);
  },

  shape(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = shapePrompt(kind, sub.introduced, c.rng);
    const at = place(c.w, c.h);
    const cell = Math.min((c.w - 80) / 3, (c.h - 260) / 2, 200);
    const cards = q.tiles.map((t, i) => ({
      id: t.id, shape: { kind: t.kind, turn: t.turn }, bare: true,
      at: at(c.w / 2 + ((i % 3) - 1) * cell, c.h * 0.5 + 40 + (Math.floor(i / 3) - 0.5) * cell, cell * 0.92 * t.scale),
    }));
    const ask = [part(c.T.farm.shape(c.T.farm.shapeNames[kind]), c.lang)];
    const found = new Set();
    let misses = 0;
    return {
      subjectId: kind, target: kind, cards, script: [{ say: ask }], parts: ask,
      view: () => ({ targets: q.targets, found: [...found], tiles: q.tiles.map((t) => t.id), misses }),
      tap(id, api) {
        if (found.has(id)) return undefined;
        if (q.targets.includes(id)) {
          found.add(id);
          api.world.bloom(id);
          return found.size === q.targets.length ? api.succeed(misses) : undefined;
        }
        misses += 1;
        api.world.wiggle(id);
        const say = [part(c.T.tryAgain, c.lang), ...ask];
        if (misses >= 2) {
          q.targets.filter((t) => !found.has(t)).forEach((t) => api.world.glow(t));
          say.push(part(c.T.glow, c.lang));
        }
        return api.say(say);
      },
    };
  },
};

// One tap on a card judges the prompt: the shared round decides right or miss.
function roundSpec(subjectId, targetCard, cards, optionIds, parts, script = [{ say: parts }]) {
  return { subjectId, target: targetCard, cards, script, parts, round: createRound(targetCard, optionIds) };
}

export function buildFarmPrompt(kind, sub, ctx) {
  return builders[kind](sub, { rng: Math.random, cap: 20, w: 1180, h: 820, ...ctx });
}
