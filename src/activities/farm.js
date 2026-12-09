// Counting Farm prompts. Each builder returns plain data (cards, what Mithu says, how a tap is judged)
// so a prompt can be checked without a browser. Positions are CSS pixels from the top-left of the screen.
import { pickNext } from '../engine/adaptive.js';
import { createRound } from '../engine/round.js';
import { numberWord } from '../data/numbers.js';
import { phrase, feedSay, thanksSay, sceneSay, pickScene } from '../data/variety.js';
import { FEED_SCENES, ADD_SCENES, TAKE_SCENES, THINGS, TAKERS } from '../data/scenes.js';
import { topZone, TOP_BUTTONS, BOTTOM_MARGIN, MIN_TAP } from '../world/layout.js';
import {
  numberChoices, comparePrompt, addPrompt, takePrompt, patternPrompt, shapePrompt, MAX_GROUP, LADDER_LIMIT,
  neighbourPrompt, samePrompt, barPrompt, picturePrompt, tensPrompt, skipPrompt, SUM_LIMIT,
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
// It is fitted into the band above the choice cards and `maxW` pixels wide, so it never reaches the buttons.
function group(n, icon, c, { cx, maxW, idPrefix = 'g', size = 64 }) {
  const at = place(c.w, c.h);
  const zone = topZone(c.w, c.h);
  const cols = n <= 10 ? 5 : 10;
  const rows = Math.ceil(n / cols);
  const cell = Math.min(size + 6, maxW / cols, (zone.bottom - zone.top) / rows);
  const y0 = zone.top + ((zone.bottom - zone.top) - rows * cell) / 2 + cell / 2;
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const x = cx + ((i % cols) - (inRow - 1) / 2) * cell;
    return { id: `${idPrefix}${i}`, icon, bare: true, still: true, at: at(x, y0 + r * cell, cell - 4) };
  });
}

// Largest square size (between min and max) at which `count` items fit a w by h area.
function fitGrid(count, w, h, max, min) {
  for (let size = max; size >= min; size -= 2) {
    const cols = Math.floor(w / (size + 4));
    if (cols > 0 && Math.ceil(count / cols) * (size + 4) <= h) return { size, cols };
  }
  return null;
}

// One attempt at the feed layout for n bananas with `extra` spare ones and tray cells of at most `cellMax`.
// `ok` says every tap target is at least 72 px and the bunny and the given bananas have room.
function tryFeed(n, w, h, extra, cellMax) {
  const wide = w > h * 1.4;
  const total = n + extra;
  const bunny = wide ? Math.max(MIN_TAP, Math.min(150, h * 0.2)) : 0;
  const left = wide ? bunny + 36 : 20;
  const trayW = w - left - 20;
  const cols = Math.max(1, Math.min(total, h < 500 ? 11 : 8, Math.floor(trayW / cellMax)));
  const cell = Math.min(cellMax, trayW / cols);
  const rows = Math.ceil(total / cols);
  const trayTop = h - BOTTOM_MARGIN - rows * cell;
  const bandH = trayTop - TOP_BUTTONS - 6;
  const cx = left + trayW / 2;
  const tray = Array.from({ length: total }, (_, i) => {
    const inRow = Math.min(cols, total - Math.floor(i / cols) * cols);
    return { x: cx + ((i % cols) - (inRow - 1) / 2) * cell, y: trayTop + cell / 2 + Math.floor(i / cols) * cell, size: Math.min(88, cell * 0.92) };
  });
  const bunnySize = wide ? bunny : Math.max(MIN_TAP, Math.min(150, bandH * 0.85));
  const bunnyAt = wide
    ? { x: 20 + bunny / 2, y: (TOP_BUTTONS + h - BOTTOM_MARGIN) / 2, size: bunny }
    : { x: 20 + bunnySize / 2, y: TOP_BUTTONS + bandH / 2, size: bunnySize };
  const givenLeft = wide ? left : bunnyAt.x + bunnySize / 2 + 16;
  const fit = fitGrid(total, w - 20 - givenLeft, bandH, 56, 24);
  const gs = fit ?? { size: 24, cols: Math.max(1, Math.floor((w - 20 - givenLeft) / 28)) };
  const gCell = gs.size + 4;
  const given = Array.from({ length: total }, (_, i) => ({
    x: givenLeft + (i % gs.cols) * gCell + gCell / 2, y: TOP_BUTTONS + Math.floor(i / gs.cols) * gCell + gCell / 2, size: gs.size,
  }));
  const ok = !!fit && cell * 0.92 >= MIN_TAP - 0.01 && bandH >= (wide ? 40 : MIN_TAP + 24);
  return { ok, layout: { total, tray, given, bunny: bunnyAt } };
}

const CELL_STEPS = [100, 90, 80, 72 / 0.92];

// The feed layout for n bananas, or null when the screen cannot keep every tap target at 72 px.
// Wide screens put the bunny in a column on the left; tall ones put it above the tray. The bananas she
// has given sit in the band between the buttons and the tray. Tray cells shrink to the smallest that
// still keeps 72 px bananas before giving up.
export function feedLayout(n, w, h) {
  for (const extra of [3, 1]) {
    for (const cellMax of CELL_STEPS) {
      const t = tryFeed(n, w, h, extra, cellMax);
      if (t.ok) return t.layout;
    }
  }
  return null;
}

// A screen too small for any count still gets a prompt: one banana, laid out as well as it can be.
const feedLayoutOrBest = (n, w, h) => feedLayout(n, w, h) ?? feedLayout(1, w, h) ?? tryFeed(1, w, h, 1, CELL_STEPS.at(-1)).layout;

const numeralCards = (ids) => ids.map((n, i) => ({ id: String(n), text: String(n), petal: PETALS[i % PETALS.length] }));
const sayParts = (script) => script.flatMap((s) => s.say ?? []);
const words = (n, lang) => numberWord(n, lang);

// Adding: two groups appear one after the other, then she taps how many there are now.
function addSum(sub, c, limit, key = pickTarget(sub, c.rng)) {
  const q = addPrompt(key, c.rng, limit);
  const scene = pickScene('add', ADD_SCENES, c.vrng);
  const left = group(q.a, scene.icon, c, { cx: c.w * 0.27, maxW: c.w * 0.44, idPrefix: 'd' });
  const right = group(q.b, scene.icon, c, { cx: c.w * 0.73, maxW: c.w * 0.44, idPrefix: 'e' });
  const here = sceneSay(c.lang, 'here', scene, q.a);
  const join = [...sceneSay(c.lang, 'join', scene, q.b), part(phrase(c.lang, 'nowAdd', c.vrng), c.lang)];
  return roundSpec(key, String(q.answer), [...left, ...numeralCards(q.choices)], q.choices.map(String), [...here, ...join], [
    { say: here }, { add: right }, { say: join },
  ]);
}

// Taking away: some fly off, then she taps how many are left.
function takeAway(sub, c, limit, key = pickTarget(sub, c.rng)) {
  const q = takePrompt(key, c.rng, limit);
  const scene = pickScene('take', TAKE_SCENES, c.vrng);
  const birds = group(q.a, scene.icon, c, { cx: c.w / 2, maxW: c.w * 0.9, idPrefix: 'v' });
  const here = sceneSay(c.lang, 'here', scene, q.a);
  const go = sceneSay(c.lang, 'go', scene, q.b);
  const left = [part(phrase(c.lang, 'nowTake', c.vrng), c.lang)];
  const flying = birds.slice(q.a - q.b).map((b) => b.id);
  return roundSpec(key, String(q.answer), [...birds, ...numeralCards(q.choices)], q.choices.map(String), [...here, ...go, ...left], [
    { say: here }, { say: go }, { away: flying }, { say: left },
  ]);
}

// Numbers said aloud for a sequence: in English the question leads, in Hindi it follows ("सात से पहले ...").
const numberSay = (c, lead, nums) => {
  const said = nums.flatMap((n, i) => (i ? [part(c.T.and, c.lang), part(words(n, c.lang), c.lang)] : [part(words(n, c.lang), c.lang)]));
  return c.lang === 'en' ? [part(lead, c.lang), ...said] : [...said, part(lead, c.lang)];
};
const BAR_ASK = { long: 'longAsk', short: 'shortAsk', tall: 'tallAsk', low: 'lowAsk' };

const builders = {
  feed(sub, c) {
    const n = pickTarget(sub, c.rng, (x) => x <= Math.min(c.cap, MAX_GROUP) && feedLayout(x, c.w, c.h));
    const at = place(c.w, c.h);
    const lay = feedLayoutOrBest(n, c.w, c.h);
    const spot = ({ x, y, size }) => at(x, y, size);
    const scene = pickScene('feed', FEED_SCENES, c.vrng);
    // The one who is given the things keeps the card id `bunny`, whoever it is, so a tap is judged the same.
    const cards = [
      { id: 'bunny', icon: TAKERS[scene.taker].icon, bare: true, at: spot(lay.bunny) },
      ...lay.tray.map((t, i) => ({ id: `b${i}`, icon: scene.icon, bare: true, at: spot(t) })),
    ];
    const ask = feedSay(c.lang, scene, n, c.vrng);
    const given = [];
    let misses = 0;
    return {
      subjectId: n, target: n, cards, script: [{ say: ask }], parts: ask, layout: lay,
      view: () => ({ need: n, given: given.length, tray: lay.total, misses }),
      tap(id, api) {
        if (id === 'bunny') {
          if (given.length === n) {
            return api.succeed(misses, thanksSay(c.lang, scene, n, c.vrng));
          }
          misses += 1;
          api.world.wiggle('bunny');
          given.splice(0).forEach((b) => api.world.moveCard(b, spot(lay.tray[Number(b.slice(1))])));
          if (misses >= 2) for (let i = 0; i < n; i++) api.world.glow(`b${i}`);
          return api.say([part(phrase(c.lang, 'tryAgain', c.vrng), c.lang), ...ask]);
        }
        if (id.startsWith('b') && !given.includes(id)) {
          given.push(id);
          api.world.moveCard(id, spot(lay.given[given.length - 1]));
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
    const ask = [part(withGroup ? phrase(c.lang, 'howMany', c.vrng) : phrase(c.lang, 'findNumber', c.vrng, words(n, c.lang)), c.lang)];
    const cards = [...(withGroup ? group(n, pickScene('count', THINGS, c.vrng).icon, c, { cx: c.w / 2, maxW: c.w * 0.9 }) : []), ...numeralCards(ids)];
    return roundSpec(n, String(n), cards, ids.map(String), ask);
  },

  compare(sub, c) {
    const larger = pickTarget(sub, c.rng);
    const q = comparePrompt(larger, c.rng);
    const icon = pickScene('compare', THINGS, c.vrng).icon;
    const cards = ['left', 'right'].map((side, i) => ({ id: side, icon, count: q.counts[side], petal: PETALS[i * 2] }));
    const ask = [part(phrase(c.lang, q.ask === 'more' ? 'more' : 'fewer', c.vrng), c.lang)];
    return roundSpec(larger, q.target, cards, ['left', 'right'], ask);
  },

  add: (sub, c) => addSum(sub, c, SUM_LIMIT),
  take: (sub, c) => takeAway(sub, c, SUM_LIMIT),

  // Within 20 the same two games return with bigger groups; the first ten sit as a ten-frame (rows of 5).
  addten(sub, c) {
    const key = pickTarget(sub, c.rng);
    return key.includes('+') ? addSum(sub, c, LADDER_LIMIT, key) : takeAway(sub, c, LADDER_LIMIT, key);
  },

  pattern(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = patternPrompt(kind, c.rng);
    const at = place(c.w, c.h);
    const n = q.seq.length + 1;
    const zone = topZone(c.w, c.h);
    const lines = (c.w - 40) / n < 48 ? 2 : 1;
    const perLine = Math.ceil(n / lines);
    const size = Math.min(76, (c.w - 40) / perLine - 6, ((zone.bottom - zone.top) / lines) - 6);
    const spot = (i) => at(c.w / 2 + ((i % perLine) - (Math.min(perLine, n - Math.floor(i / perLine) * perLine) - 1) / 2) * (size + 6),
      zone.top + ((zone.bottom - zone.top) / lines) * (Math.floor(i / perLine) + 0.5), size);
    const beads = q.seq.map((b, i) => ({ id: `p${i}`, icon: b, bare: true, still: true, at: spot(i) }));
    const slot = { id: 'slot', icon: '❔', bare: true, still: true, at: spot(q.seq.length) };
    const choices = q.choices.map((b, i) => ({ id: b, icon: b, petal: PETALS[i % PETALS.length] }));
    const ask = [part(phrase(c.lang, 'pattern', c.vrng), c.lang)];
    return roundSpec(kind, q.answer, [...beads, slot, ...choices], q.choices, ask);
  },

  shape(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = shapePrompt(kind, sub.introduced, c.rng);
    const at = place(c.w, c.h);
    // 6 tiles in the grid (2, 3 or 6 columns) that gives the biggest cells between the buttons and the corner.
    const availH = c.h - TOP_BUTTONS - BOTTOM_MARGIN;
    const grid = [2, 3, 6].map((cols) => ({ cols, cell: Math.min((c.w - 40) / cols, availH / Math.ceil(6 / cols), 200) })).sort((a, b) => b.cell - a.cell)[0];
    const rows = Math.ceil(6 / grid.cols);
    const cards = q.tiles.map((t, i) => ({
      id: t.id, shape: { kind: t.kind, turn: t.turn }, bare: true,
      at: at(c.w / 2 + ((i % grid.cols) - (grid.cols - 1) / 2) * grid.cell, TOP_BUTTONS + (availH - rows * grid.cell) / 2 + grid.cell / 2 + Math.floor(i / grid.cols) * grid.cell,
        Math.min(grid.cell, Math.max(MIN_TAP, grid.cell * 0.92 * t.scale))),
    }));
    const ask = [part(phrase(c.lang, 'shape', c.vrng, c.T.farm.shapeNames[kind]), c.lang)];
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
        const say = [part(phrase(c.lang, 'tryAgain', c.vrng), c.lang), ...ask];
        if (misses >= 2) {
          q.targets.filter((t) => !found.has(t)).forEach((t) => api.world.glow(t));
          say.push(part(phrase(c.lang, 'glow', c.vrng), c.lang));
        }
        return api.say(say);
      },
    };
  },

  // Before, after and between up to 20: the numbers show on the word bar with a ? where the answer goes.
  neighbours(sub, c) {
    const key = pickTarget(sub, c.rng);
    const q = neighbourPrompt(key, c.rng);
    const lead = phrase(c.lang, { before: 'nbBefore', after: 'nbAfter', between: 'nbBetween' }[q.ask], c.vrng);
    const ask = numberSay(c, lead, q.ask === 'between' ? [q.at - 1, q.at + 1] : [q.at]);
    return { ...roundSpec(key, String(q.answer), numeralCards(q.choices), q.choices.map(String), ask), wordBar: q.shown.join('   ') };
  },

  // The same number as the group above, among three groups.
  same(sub, c) {
    const n = pickTarget(sub, c.rng);
    const q = samePrompt(n, c.rng);
    const top = pickScene('same', THINGS, c.vrng).icon;
    const below = THINGS.find((t) => t.icon !== top).icon;
    const cards = q.counts.map((k, i) => ({ id: `n${k}`, icon: below, count: k, petal: PETALS[i % PETALS.length] }));
    const ask = [part(phrase(c.lang, 'sameAsk', c.vrng), c.lang)];
    return roundSpec(n, `n${n}`, [...group(n, top, c, { cx: c.w / 2, maxW: c.w * 0.9 }), ...cards], q.counts.map((k) => `n${k}`), ask);
  },

  // Longer, shorter, taller and lower: three ribbons or towers whose sizes differ clearly.
  length(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = barPrompt(kind, c.rng);
    const cards = q.bars.map((b, i) => ({ id: b.id, bar: { len: b.len, vertical: q.vertical }, petal: PETALS[(i * 2) % PETALS.length] }));
    return roundSpec(kind, q.answer, cards, q.bars.map((b) => b.id), [part(phrase(c.lang, BAR_ASK[kind], c.vrng), c.lang)]);
  },

  // A shape inside everyday pictures: tap the picture that looks like the shape.
  picture(sub, c) {
    const kind = pickTarget(sub, c.rng);
    const q = picturePrompt(kind, c.rng);
    const cards = q.choices.map((icon, i) => ({ id: icon, icon, petal: PETALS[i % PETALS.length] }));
    return roundSpec(kind, q.answer, cards, q.choices, [part(phrase(c.lang, 'shapeFind', c.vrng, c.T.farm.shapeNames[kind]), c.lang)]);
  },

  // Tens and ones to 99: bundles of ten beside single ones.
  tens(sub, c) {
    const n = pickTarget(sub, c.rng);
    const q = tensPrompt(n, c.rng);
    const scene = pickScene('count', THINGS, c.vrng);
    const bundles = group(q.tens, '🔟', c, { cx: c.w * 0.27, maxW: c.w * 0.44, idPrefix: 't' });
    const ones = group(q.ones, scene.icon, c, { cx: c.w * 0.73, maxW: c.w * 0.44, idPrefix: 'o' });
    return roundSpec(n, String(n), [...bundles, ...ones, ...numeralCards(q.choices)], q.choices.map(String), [part(phrase(c.lang, 'tensAsk', c.vrng), c.lang)]);
  },

  // Counting in 2s, 5s and 10s: the jumps so far are said and shown; she taps the next one.
  skip(sub, c) {
    const key = pickTarget(sub, c.rng);
    const q = skipPrompt(key, c.rng);
    const ask = [part(phrase(c.lang, 'skipLead', c.vrng), c.lang), ...q.shown.map((n) => part(words(n, c.lang), c.lang)), part(phrase(c.lang, 'skipTail', c.vrng), c.lang)];
    return { ...roundSpec(key, String(q.answer), numeralCards(q.choices), q.choices.map(String), ask), wordBar: [...q.shown, '?'].join('   ') };
  },
};

// One tap on a card judges the prompt: the shared round decides right or miss.
function roundSpec(subjectId, targetCard, cards, optionIds, parts, script = [{ say: parts }]) {
  return { subjectId, target: targetCard, cards, script, parts, round: createRound(targetCard, optionIds) };
}

export function buildFarmPrompt(kind, sub, ctx) {
  return builders[kind](sub, { rng: Math.random, vrng: Math.random, cap: 20, w: 1180, h: 820, ...ctx });
}
