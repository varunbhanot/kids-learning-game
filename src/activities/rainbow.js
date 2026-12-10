// Rainbow Hill prompts. Each builder returns plain data (cards, what Mithu says, how a tap is judged) like the
// Counting Farm's, so a prompt can be checked without a browser. Positions are CSS pixels from the top-left.
// Mithu says every question aloud; nothing here asks her to read.
import { pickNext, choicesFor } from '../engine/adaptive.js';
import { createRound } from '../engine/round.js';
import { phrase } from '../data/variety.js';
import { colourWord, colourById, positionClause } from '../data/rainbow.js';
import { huntPrompt, sortPrompt, oddPrompt, wherePrompt, knownColours, sortAllowed, huntOpen } from '../engine/rainbow.js';
import { TOP_BUTTONS, BOTTOM_MARGIN, MIN_TAP, rowRects, topZone } from '../world/layout.js';
import { pickTarget } from './farm.js';

export const RAINBOW_MENU = [
  { kind: 'name', label: 'Name the colour', icon: '🎨' },
  { kind: 'where', label: 'On, under, behind', icon: '📍' },
  { kind: 'odd', label: 'Odd one out', icon: '🤔' },
  { kind: 'sort', label: 'Sort into baskets', icon: '🧺' },
  { kind: 'hunt', label: 'Colour hunt', icon: '🔍', door: true },
];
export const RAINBOW_KINDS = RAINBOW_MENU.map((m) => m.kind);

// The colour hunt is a door that stays asleep until the colour names are steady; the rest are open from the start.
export const rainbowOpen = (kind, subs) => (kind === 'hunt' ? huntOpen(subs.name) : true);

const part = (text, lang) => ({ text, lang });
const place = (w, h) => (x, y, size) => ({ x: x / w - 0.5, y: 0.5 - y / h, size: size / Math.min(w, h) });

// "Which colour is" + "red" in English; "लाल" + "रंग कौन सा है?" in Hindi: the colour word leads in Hindi.
function colourSay(lang, key, id, vrng) {
  const lead = phrase(lang, key, vrng);
  const word = colourWord(id, lang);
  return lang === 'en' ? [part(lead, lang), part(word, lang)] : [part(word, lang), part(lead, lang)];
}

const roundSpec = (subjectId, target, cards, optionIds, parts) => ({ subjectId, target, cards, script: [{ say: parts }], parts, round: createRound(target, optionIds) });

// `count` cards in the grid (2, 3, 4 or 6 columns) that gives the biggest cells between the buttons and the corner.
function gridAt(count, c, colsList) {
  const at = place(c.w, c.h);
  const availH = c.h - TOP_BUTTONS - BOTTOM_MARGIN;
  const grid = colsList.map((cols) => ({ cols, cell: Math.min((c.w - 40) / cols, availH / Math.ceil(count / cols), 220) })).sort((a, b) => b.cell - a.cell)[0];
  const rows = Math.ceil(count / grid.cols);
  return (i, scale = 1) => {
    const inRow = Math.min(grid.cols, count - Math.floor(i / grid.cols) * grid.cols);
    return at(c.w / 2 + ((i % grid.cols) - (inRow - 1) / 2) * grid.cell, TOP_BUTTONS + (availH - rows * grid.cell) / 2 + grid.cell / 2 + Math.floor(i / grid.cols) * grid.cell,
      Math.min(grid.cell, Math.max(MIN_TAP, grid.cell * 0.92 * scale)));
  };
}

const builders = {
  // Which colour is red? Three swatches; the colours she has got, so a new one joins only when she is steady.
  name(c) {
    const target = pickNext(c.subs.name, c.rng).id;
    const ids = choicesFor(c.subs.name, target, 3, c.rng);
    const cards = ids.map((id) => ({ id, swatch: colourById(id).hex, bare: true }));
    return roundSpec(target, target, cards, ids, colourSay(c.lang, 'rbName', target, c.vrng));
  },

  // Find every thing of one colour among six. Wrong taps are kept as colours so a red and green mix-up shows.
  hunt(c) {
    const sub = c.subs.hunt;
    const known = knownColours(c.subs.name);
    const target = pickTarget(sub, c.rng, (id) => known.includes(id));
    const item = sub.items[target];
    const mixed = Object.entries(item?.confused ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const q = huntPrompt(target, c.rng, mixed);
    const slot = gridAt(6, c, [2, 3, 6]);
    const cards = q.tiles.map((t, i) => ({ id: t.id, icon: t.icon, bare: true, at: slot(i) }));
    const ask = colourSay(c.lang, 'rbHunt', target, c.vrng);
    const found = new Set();
    const wrongIds = [];
    let misses = 0;
    return {
      subjectId: target, target, cards, script: [{ say: ask }], parts: ask, wrongIds,
      view: () => ({ targets: q.targets, found: [...found], tiles: q.tiles.map((t) => t.id), misses }),
      tap(id, api) {
        if (found.has(id)) return undefined;
        if (q.targets.includes(id)) {
          found.add(id);
          api.world.bloom(id);
          return found.size === q.targets.length ? api.succeed(misses) : undefined;
        }
        misses += 1;
        wrongIds.push(q.tiles.find((t) => t.id === id).colour);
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

  // Five things go into two or three baskets, one at a time; a miss on a thing counts for the whole round.
  sort(c) {
    const sub = c.subs.sort;
    const known = knownColours(c.subs.name);
    const key = pickTarget(sub, c.rng, (k) => sortAllowed(k, known));
    const q = sortPrompt(key, known, c.rng);
    const at = place(c.w, c.h);
    const row = rowRects(q.baskets.length, c.w, c.h);
    const size = Math.min(row[0].size, (c.w - 40) / (q.baskets.length * 1.18));
    const baskets = q.baskets.map((b, i) => ({ id: b.id, ...(b.swatch ? { swatch: b.swatch } : { icon: b.icon }), bare: true, at: at(c.w / 2 + (i - (q.baskets.length - 1) / 2) * size * 1.18, row[i].y, size) }));
    const zone = topZone(c.w, c.h);
    const itemSize = Math.max(MIN_TAP, Math.min(150, zone.bottom - zone.top - 10));
    const itemCard = (it) => ({ id: it.id, icon: it.icon, bare: true, still: true, at: at(c.w / 2, (zone.top + zone.bottom) / 2, itemSize) });
    const ask = [part(phrase(c.lang, key.startsWith('colour') ? 'rbSortColour' : 'rbSortKind', c.vrng), c.lang)];
    const tucked = Object.fromEntries(q.baskets.map((b) => [b.id, 0]));
    let next = 0;
    let misses = 0;
    let missesOnThis = 0;
    let waiting = false;
    return {
      subjectId: key, target: key, cards: [...baskets, itemCard(q.items[0])], script: [{ say: ask }], parts: ask,
      view: () => ({ items: q.items.map((i) => i.id), now: q.items[next]?.id ?? null, answer: q.items[next]?.basket ?? null, placed: next, baskets: q.baskets.map((b) => b.id), misses }),
      tap(id, api) {
        if (waiting || !(id in tucked) || next >= q.items.length) return undefined;
        const it = q.items[next];
        if (id !== it.basket) {
          misses += 1;
          missesOnThis += 1;
          api.world.wiggle(id);
          const say = [part(phrase(c.lang, 'tryAgain', c.vrng), c.lang)];
          if (missesOnThis >= 2) { api.world.glow(it.basket); say.push(part(phrase(c.lang, 'glow', c.vrng), c.lang)); }
          return api.say(say);
        }
        waiting = true;
        missesOnThis = 0;
        api.world.bloom(id);
        const k = tucked[id]++;
        const b = baskets.find((x) => x.id === id).at;
        api.world.moveCard(it.id, { x: b.x + (k - 1) * b.size * 0.22, y: b.y + b.size * 0.08 * (k % 2), size: b.size * 0.3 });
        next += 1;
        if (next === q.items.length) return api.succeed(misses);
        const token = api.token();
        return setTimeout(() => {
          if (!api.alive(token)) return;
          api.world.addCards([itemCard(q.items[next])]);
          waiting = false;
        }, 700);
      },
    };
  },

  // Three alike and one different: by colour, by size or by kind; the rule is never said, she looks.
  odd(c) {
    const key = pickTarget(c.subs.odd, c.rng);
    const q = oddPrompt(key, c.rng);
    const slot = gridAt(4, c, [2, 4]);
    const cards = q.cards.map((card, i) => ({ id: card.id, ...(card.swatch ? { swatch: card.swatch } : { icon: card.icon }), bare: true, at: slot(i, card.scale ?? 1) }));
    return roundSpec(key, q.answer, cards, q.cards.map((x) => x.id), [part(phrase(c.lang, 'rbOdd', c.vrng), c.lang)]);
  },

  // Where is the ball? Three pictures of the same thing, one for each position.
  where(c) {
    const rel = pickNext(c.subs.where, c.rng).id;
    const q = wherePrompt(rel, c.rng);
    const cards = q.cards.map((card) => ({ id: card.id, scene: card.scene, bare: true }));
    const ask = [part(phrase(c.lang, 'rbWhere', c.vrng), c.lang), part(positionClause(c.lang, q.thing, rel, q.holder), c.lang)];
    return roundSpec(rel, rel, cards, q.cards.map((x) => x.id), ask);
  },
};

// `ctx.subs` holds the five subjects of the language she is hearing; `ctx.lang` is that language.
export function buildRainbowPrompt(kind, ctx) {
  return builders[kind]({ rng: Math.random, vrng: Math.random, w: 1180, h: 820, ...ctx });
}
