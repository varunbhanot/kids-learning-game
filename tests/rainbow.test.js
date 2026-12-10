// Source: approved plan KILG-47, part rainbow-hill. Rainbow Hill teaches colour names, colour hunts, sorting into
// baskets, odd one out and on, under, behind, each skill tracked on the KILG-41 engine in each language. The
// fairness rule of that plan: one clear right answer, a tap with no reading, no luck, and no miss that colour
// vision could explain (red against green, or two lookalike colours, is never the only difference in a round).
import { describe, it, expect, vi } from 'vitest';
import { createSubject, recordPrompt, isKnown, knownCount } from '../src/engine/adaptive.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import {
  COLOURS, COLOUR_THINGS, KINDS, POSITIONS, POSITION_HOLDERS, ORDERS, subjectName, positionClause, RAINBOW_SUBJECTS, RAINBOW_TAGS,
} from '../src/data/rainbow.js';
import { huntPrompt, sortPrompt, oddPrompt, wherePrompt, looksAlike, sortAllowed, huntOpen, knownColours, SMALL } from '../src/engine/rainbow.js';
import { buildRainbowPrompt, rainbowOpen, RAINBOW_KINDS } from '../src/activities/rainbow.js';
import { tagIsValid } from '../src/data/nep.js';
import { tagOf } from '../src/engine/spots.js';
import { rungLines, fixedLines, clipKey } from '../src/audio/lines.js';
import { PHRASES } from '../src/data/variety.js';
import { STRINGS } from '../src/data/strings.js';
import { MIN_TAP } from '../src/world/layout.js';

function lcg(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const ALL = COLOURS.map((c) => c.id);

describe('the colours and the things that wear them', () => {
  it('names ten colours in English and in Hindi, each word its own, and no thing wears two colours', () => {
    expect(ALL).toEqual(['red', 'yellow', 'blue', 'green', 'orange', 'purple', 'pink', 'brown', 'white', 'black']);
    for (const lang of ['en', 'hi']) expect(new Set(COLOURS.map((c) => c[lang])).size).toBe(10);
    expect(COLOURS.find((c) => c.id === 'green').hi).toBe('हरा');
    const things = Object.values(COLOUR_THINGS).flat();
    expect(new Set(things).size).toBe(things.length);
    for (const id of ALL) expect(COLOUR_THINGS[id].length, id).toBeGreaterThanOrEqual(4);
  });

  it('keeps a kind\'s basket label out of the things to sort, and no picture in two kinds', () => {
    const all = Object.values(KINDS).flatMap((k) => k.things);
    expect(new Set(all).size).toBe(all.length);
    for (const k of Object.values(KINDS)) expect(k.things).not.toContain(k.label);
  });
});

describe('the colour hunt', () => {
  it('shows six things, 2 or 3 in the asked colour and none of the rest in it or a lookalike, for every colour', () => {
    const rng = lcg();
    for (const target of ALL) {
      for (let i = 0; i < 60; i++) {
        const q = huntPrompt(target, rng);
        expect(q.tiles).toHaveLength(6);
        expect([2, 3]).toContain(q.targets.length);
        expect(new Set(q.tiles.map((t) => t.icon)).size, 'a thing twice').toBe(6);
        for (const t of q.tiles) {
          expect(COLOUR_THINGS[t.colour]).toContain(t.icon);
          if (t.colour === target) expect(q.targets).toContain(t.id);
          else { expect(q.targets).not.toContain(t.id); expect(looksAlike(t.colour, target), `${target} with ${t.colour}`).toBe(false); }
        }
      }
    }
  });

  it('puts the colour she most often taps instead on the screen with it, so the pair comes back side by side', () => {
    const rng = lcg(3);
    for (let i = 0; i < 40; i++) expect(huntPrompt('red', rng, 'yellow').tiles.map((t) => t.colour)).toContain('yellow');
  });

  it('wakes only when every colour is right on two different days, not on one lucky streak', () => {
    const order = ALL;
    const sub = createSubject(order);
    const play = (id, day) => recordPrompt(sub, id, 0, order, { day });
    // Nine colours right on two days.
    for (const id of order.slice(0, 9)) { play(id, 100); play(id, 101); }
    expect(huntOpen(sub)).toBe(false);
    // The tenth right twice on one day is one day of credit.
    play(order[9], 100); play(order[9], 100);
    expect(huntOpen(sub)).toBe(false);
    play(order[9], 102);
    expect(huntOpen(sub)).toBe(true);
    expect(rainbowOpen('hunt', { name: sub })).toBe(true);
    expect(rainbowOpen('hunt', { name: undefined })).toBe(false);
    expect(rainbowOpen('where', {})).toBe(true);
  });
});

describe('sorting into baskets', () => {
  it('gives each of 2 or 3 baskets at least one of five things, and every thing belongs to exactly its own basket', () => {
    const rng = lcg(5);
    for (const key of ['kind2', 'kind3']) {
      for (let i = 0; i < 80; i++) {
        const q = sortPrompt(key, ALL, rng);
        expect(q.baskets).toHaveLength(key.endsWith('3') ? 3 : 2);
        expect(q.items).toHaveLength(5);
        for (const b of q.baskets) expect(q.items.some((it) => it.basket === b.id)).toBe(true);
        for (const it of q.items) {
          const kind = q.baskets.find((b) => b.id === it.basket).kind;
          expect(KINDS[kind].things).toContain(it.icon);
          const others = q.baskets.filter((b) => b.kind !== kind);
          for (const o of others) expect(KINDS[o.kind].things).not.toContain(it.icon);
        }
      }
    }
  });

  it('sorts by colour only with colours she has got, never two that look alike, and every thing wears its basket\'s colour', () => {
    const rng = lcg(9);
    const known = ['red', 'yellow', 'blue', 'green', 'pink'];
    for (const key of ['colour2', 'colour3']) {
      for (let i = 0; i < 80; i++) {
        const q = sortPrompt(key, known, rng);
        expect(q.baskets.every((b) => known.includes(b.colour))).toBe(true);
        for (const a of q.baskets) for (const b of q.baskets) if (a !== b) expect(looksAlike(a.colour, b.colour)).toBe(false);
        for (const it of q.items) expect(COLOUR_THINGS[q.baskets.find((b) => b.id === it.basket).colour]).toContain(it.icon);
      }
    }
  });

  it('asks nothing by colour until she has two (or three) colours that do not look alike', () => {
    expect(sortAllowed('colour2', ['red'])).toBe(false);
    expect(sortAllowed('colour2', ['red', 'green'])).toBe(false);
    expect(sortAllowed('colour2', ['red', 'yellow'])).toBe(true);
    expect(sortAllowed('colour3', ['red', 'yellow'])).toBe(false);
    expect(sortAllowed('colour3', ['red', 'green', 'yellow'])).toBe(false);
    expect(sortAllowed('colour3', ['red', 'yellow', 'blue'])).toBe(true);
    expect(sortAllowed('kind2', [])).toBe(true);
    expect(() => sortPrompt('colour2', ['red', 'green'], lcg())).toThrow();
  });

  it('counts a colour as one she has got only from box 1 on', () => {
    const sub = createSubject(ALL);
    expect(knownColours(sub)).toEqual([]);
    sub.items.red.box = 1;
    expect(knownColours(sub)).toEqual(['red']);
    expect(knownColours(undefined)).toEqual([]);
  });
});

describe('odd one out', () => {
  it('has three alike and one different in every kind of round, and the answer is the different one', () => {
    const rng = lcg(13);
    for (let i = 0; i < 120; i++) {
      const colour = oddPrompt('colour', rng);
      const hexes = colour.cards.map((c) => c.swatch);
      const odd = colour.cards.find((c) => c.id === colour.answer);
      expect(hexes.filter((h) => h === odd.swatch)).toHaveLength(1);
      expect(new Set(hexes).size).toBe(2);
      expect(looksAlike(odd.colour, colour.cards.find((c) => c !== odd).colour)).toBe(false);

      const size = oddPrompt('size', rng);
      const oddSize = size.cards.find((c) => c.id === size.answer);
      expect(new Set(size.cards.map((c) => c.icon)).size).toBe(1);
      expect(size.cards.filter((c) => c.scale === oddSize.scale)).toHaveLength(1);
      expect(new Set(size.cards.map((c) => c.scale))).toEqual(new Set([1, SMALL]));

      const kind = oddPrompt('kind', rng);
      const kindOf = (icon) => Object.keys(KINDS).find((k) => KINDS[k].things.includes(icon));
      const kinds = kind.cards.map((c) => kindOf(c.icon));
      expect(new Set(kinds).size).toBe(2);
      expect(kinds.filter((k) => k === kindOf(kind.cards.find((c) => c.id === kind.answer).icon))).toHaveLength(1);
      expect(new Set(kind.cards.map((c) => c.icon)).size).toBe(4);
    }
  });
});

describe('on, under and behind', () => {
  it('shows the three positions of one thing, the asked one right, each in a holder that shows it plainly', () => {
    const rng = lcg(21);
    for (const rel of POSITIONS) {
      for (let i = 0; i < 40; i++) {
        const q = wherePrompt(rel, rng);
        expect(q.cards.map((c) => c.id).sort()).toEqual([...POSITIONS].sort());
        expect(q.answer).toBe(rel);
        expect(new Set(q.cards.map((c) => c.scene.icon)).size).toBe(1);
        for (const c of q.cards) {
          expect(c.scene.rel).toBe(c.id);
          expect(POSITION_HOLDERS[c.id]).toContain(c.scene.holder);
        }
        expect(q.cards.find((c) => c.id === rel).scene.holder).toBe(q.holder);
      }
    }
  });

  it('says where the thing is in plain words in both languages', () => {
    expect(positionClause('en', 'ball', 'on', 'table')).toBe('the ball is on the table.');
    expect(positionClause('en', 'cat', 'under', 'table')).toBe('the cat is under the table.');
    expect(positionClause('en', 'bird', 'behind', 'box')).toBe('the bird is behind the box.');
    expect(positionClause('hi', 'ball', 'on', 'table')).toBe('गेंद मेज़ पर है।');
    expect(positionClause('hi', 'cat', 'under', 'table')).toBe('बिल्ली मेज़ के नीचे है।');
    expect(positionClause('hi', 'bird', 'behind', 'box')).toBe('चिड़िया डिब्बे के पीछे है।');
  });
});

describe('each skill is tracked apart, per language, on the KILG-41 engine', () => {
  it('lists five subjects in each language and tags them with the competencies the plan names', () => {
    expect(RAINBOW_SUBJECTS).toHaveLength(10);
    for (const lang of ['en', 'hi']) {
      expect(RAINBOW_TAGS[subjectName('name', lang)]).toEqual({ goal: 'CG-2', competency: 'C-2.1' });
      expect(RAINBOW_TAGS[subjectName('hunt', lang)]).toEqual({ goal: 'CG-2', competency: 'C-2.1' });
      expect(RAINBOW_TAGS[subjectName('sort', lang)]).toEqual({ goal: 'CG-8', competency: 'C-8.1' });
      expect(RAINBOW_TAGS[subjectName('odd', lang)]).toEqual({ goal: 'CG-7', competency: 'C-7.1' });
      expect(RAINBOW_TAGS[subjectName('where', lang)]).toEqual({ goal: 'CG-8', competency: 'C-8.8' });
    }
    for (const s of RAINBOW_SUBJECTS) { expect(tagIsValid(tagOf(s)), s).toBe(true); }
  });

  it('knows red in English after right answers on 4 days over 11, and says nothing of लाल', () => {
    const progress = freshProgress();
    const en = subjectOf(progress, subjectName('name', 'en'), ORDERS.name);
    const hi = subjectOf(progress, subjectName('name', 'hi'), ORDERS.name);
    for (const day of [100, 100, 101, 104, 111]) recordPrompt(en, 'red', 0, ORDERS.name, { day });
    expect(isKnown(en, 'red')).toBe(true);
    expect(knownCount(en)).toBe(1);
    expect(hi.items.red.seen).toBe(0);
    expect(isKnown(hi, 'red')).toBe(false);
  });

  it('records a red tapped for green as a mix-up of that pair, in the language she was asked in', () => {
    const progress = freshProgress();
    const sub = subjectOf(progress, subjectName('hunt', 'hi'), ORDERS.hunt);
    for (const id of ['green']) sub.items[id] ??= { ...sub.items.red };
    recordPrompt(sub, 'red', 1, ORDERS.hunt, { day: 100, wrong: ['green'] });
    expect(sub.items.red.confused.green).toBe(1);
    expect(sub.items.red.confusedOn.green).toEqual([100]);
  });
});

// Builds a prompt the way the page does: the five subjects of one language, a fixed rng.
function subsFor(lang, { known = ALL.slice(0, 5) } = {}) {
  const progress = freshProgress();
  const subs = Object.fromEntries(RAINBOW_KINDS.map((k) => [k, subjectOf(progress, subjectName(k, lang), ORDERS[k])]));
  for (const id of known) {
    subs.name.items[id] ??= { ...subs.name.items.red };
    if (!subs.name.introduced.includes(id)) subs.name.introduced.push(id);
    Object.assign(subs.name.items[id], { box: 1, step: 2 });
  }
  return subs;
}
const ctx = (lang, extra = {}) => ({ lang, subs: subsFor(lang), rng: lcg(2), vrng: lcg(4), w: 1180, h: 820, ...extra });
const spokenText = (spec) => spec.parts.map((p) => p.text).join(' ');

describe('what Mithu says', () => {
  it('names the colour after the lead in English and before it in Hindi, as one tap on a swatch decides', () => {
    const en = buildRainbowPrompt('name', ctx('en'));
    const target = en.target;
    expect(en.parts[1].text).toBe(COLOURS.find((c) => c.id === target).en);
    expect(PHRASES.en.rbName).toContain(en.parts[0].text);
    expect(en.cards).toHaveLength(3);
    expect(en.cards.map((c) => c.id)).toContain(target);
    expect(en.cards.every((c) => /^#/.test(c.swatch))).toBe(true);
    const hi = buildRainbowPrompt('name', ctx('hi'));
    expect(hi.parts[0].text).toBe(COLOURS.find((c) => c.id === hi.target).hi);
    expect(PHRASES.hi.rbName).toContain(hi.parts[1].text);
  });

  it('says where the thing is as a lead and one whole sentence', () => {
    const q = buildRainbowPrompt('where', ctx('hi'));
    expect(PHRASES.hi.rbWhere).toContain(q.parts[0].text);
    expect(q.parts[1].text).toMatch(/है।$/);
    expect(spokenText(buildRainbowPrompt('where', ctx('en')))).toMatch(/the \w+ is (on|under|behind) the (table|box)\.$/);
  });

  it('lists every colour word, every position sentence and the welcome as lines, and each needs no clip until the voices are made', () => {
    const rung = rungLines();
    for (const lang of ['en', 'hi']) {
      for (const c of COLOURS) expect(rung[lang].has(c[lang]), `${lang} ${c.id}`).toBe(true);
      expect(rung[lang].has(STRINGS[lang].rainbow.welcome)).toBe(true);
      expect(rung[lang].has(STRINGS[lang].woke.rainbow)).toBe(true);
      for (const key of ['rbName', 'rbHunt', 'rbSortColour', 'rbSortKind', 'rbOdd', 'rbWhere']) for (const text of PHRASES[lang][key]) expect(rung[lang].has(text), `${lang} ${key}`).toBe(true);
    }
    expect(rung.en.has('the ball is on the table.')).toBe(true);
    expect(rung.hi.has('बिल्ली मेज़ के नीचे है।')).toBe(true);
    // 2 pieces of the voice test: a line the grown-ups still have to make a clip for is marked, never missing silently
    const mine = fixedLines().filter((l) => l.lang === 'hi' && l.text === 'लाल');
    expect(mine).toEqual([{ lang: 'hi', text: 'लाल', rung: true }]);
    expect(clipKey('hi', 'लाल')).toBe('hi|लाल');
  });

  it('gives every phrase of Rainbow Hill three phrasings in each language', () => {
    for (const lang of ['en', 'hi']) for (const key of ['rbName', 'rbHunt', 'rbSortColour', 'rbSortKind', 'rbOdd', 'rbWhere']) expect(new Set(PHRASES[lang][key]).size, `${lang} ${key}`).toBe(3);
  });
});

// A stand-in for the page: what a round needs to draw, speak and finish.
function fakeApi() {
  const calls = { wiggle: [], glow: [], bloom: [], moved: [], added: [], said: [], succeeded: null };
  let run = 1;
  return {
    calls,
    leave: () => { run += 1; },
    token: () => run,
    alive: (t) => t === run,
    say: (parts) => calls.said.push(parts),
    succeed: (misses) => { calls.succeeded = { misses }; },
    world: {
      wiggle: (id) => calls.wiggle.push(id), glow: (id) => calls.glow.push(id), bloom: (id) => calls.bloom.push(id),
      moveCard: (id, at) => calls.moved.push({ id, at }), addCards: (cards) => calls.added.push(...cards),
    },
  };
}

describe('the colour hunt as the page plays it', () => {
  it('finishes when every target is tapped, with no miss, and wiggles, then glows the rest, after two wrong taps', () => {
    const api = fakeApi();
    const spec = buildRainbowPrompt('hunt', ctx('en', { subs: subsFor('en', { known: ALL }) }));
    const view = spec.view();
    expect(view.tiles).toHaveLength(6);
    const wrongs = view.tiles.filter((t) => !view.targets.includes(t));
    spec.tap(wrongs[0], api);
    spec.tap(wrongs[1], api);
    expect(api.calls.wiggle).toEqual([wrongs[0], wrongs[1]]);
    expect(api.calls.glow.sort()).toEqual([...view.targets].sort());
    for (const id of view.targets) spec.tap(id, api);
    expect(api.calls.succeeded).toEqual({ misses: 2 });
    expect(spec.wrongIds).toHaveLength(2);
    for (const c of spec.wrongIds) expect(c).not.toBe(spec.target);
  });

  it('counts a clean round as zero misses', () => {
    const api = fakeApi();
    const spec = buildRainbowPrompt('hunt', ctx('hi', { subs: subsFor('hi', { known: ALL }) }));
    for (const id of spec.view().targets) spec.tap(id, api);
    expect(api.calls.succeeded).toEqual({ misses: 0 });
  });
});

describe('sorting as the page plays it', () => {
  it('moves each right thing into its basket, brings the next after a pause and finishes after the fifth', () => {
    vi.useFakeTimers();
    try {
      const api = fakeApi();
      const spec = buildRainbowPrompt('sort', ctx('en'));
      expect(spec.cards.filter((c) => !c.still)).toHaveLength(spec.view().baskets.length);
      for (let n = 0; n < 5; n++) {
        const v = spec.view();
        expect(v.placed).toBe(n);
        spec.tap(v.answer, api);
        vi.advanceTimersByTime(800);
      }
      expect(api.calls.moved).toHaveLength(5);
      expect(api.calls.added).toHaveLength(4); // the first thing came with the baskets
      expect(api.calls.succeeded).toEqual({ misses: 0 });
    } finally { vi.useRealTimers(); }
  });

  it('keeps a wrong basket from placing anything, counts the miss on the round and glows the right basket on the second miss', () => {
    vi.useFakeTimers();
    try {
      const api = fakeApi();
      const spec = buildRainbowPrompt('sort', ctx('en'));
      const v = spec.view();
      const wrong = v.baskets.find((b) => b !== v.answer);
      spec.tap(wrong, api);
      spec.tap(wrong, api);
      expect(api.calls.moved).toHaveLength(0);
      expect(api.calls.glow).toEqual([v.answer]);
      expect(spec.view().misses).toBe(2);
      for (let n = 0; n < 5; n++) { spec.tap(spec.view().answer, api); vi.advanceTimersByTime(800); }
      expect(api.calls.succeeded).toEqual({ misses: 2 });
    } finally { vi.useRealTimers(); }
  });

  it('ignores a tap during the pause and adds no thing once she has left', () => {
    vi.useFakeTimers();
    try {
      const api = fakeApi();
      const spec = buildRainbowPrompt('sort', ctx('en'));
      const first = spec.view();
      spec.tap(first.answer, api);
      spec.tap(first.answer, api); // during the pause: nothing
      expect(api.calls.moved).toHaveLength(1);
      api.leave();
      vi.advanceTimersByTime(800);
      expect(api.calls.added).toHaveLength(0);
    } finally { vi.useRealTimers(); }
  });

  it('sorts by colour only with the colours she has got, and falls back to kinds when she has none', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const none = buildRainbowPrompt('sort', { ...ctx('en', { subs: subsFor('en', { known: [] }) }), rng: lcg(seed) });
      expect(none.target, `seed ${seed}`).toMatch(/^kind/);
      const lookalikes = buildRainbowPrompt('sort', { ...ctx('en', { subs: subsFor('en', { known: ['red', 'green'] }) }), rng: lcg(seed) });
      expect(lookalikes.target, `seed ${seed}`).toMatch(/^kind/);
    }
  });
});

describe('every card she taps can be tapped on every screen', () => {
  const screens = [[390, 844], [600, 900], [820, 1180], [1180, 820], [1366, 1024]];
  it.each(screens)('at %i by %i the swatches, things, baskets and pictures are at least 72 px and on the screen', (w, h) => {
    for (const kind of RAINBOW_KINDS) {
      for (let seed = 1; seed <= 6; seed++) {
        const spec = buildRainbowPrompt(kind, { ...ctx('en', { subs: subsFor('en', { known: ALL }) }), rng: lcg(seed), vrng: lcg(seed + 9), w, h });
        for (const c of spec.cards.filter((x) => !x.still && x.at)) {
          const px = c.at.size * Math.min(w, h);
          const cx = (c.at.x + 0.5) * w;
          const cy = (0.5 - c.at.y) * h;
          expect(px, `${kind} ${c.id} size at ${w}x${h}`).toBeGreaterThanOrEqual(MIN_TAP - 0.5);
          expect(cx - px / 2, `${kind} ${c.id} left`).toBeGreaterThanOrEqual(-0.5);
          expect(cx + px / 2, `${kind} ${c.id} right`).toBeLessThanOrEqual(w + 0.5);
          expect(cy - px / 2, `${kind} ${c.id} top`).toBeGreaterThanOrEqual(-0.5);
          expect(cy + px / 2, `${kind} ${c.id} bottom`).toBeLessThanOrEqual(h + 0.5);
        }
      }
    }
  });
});
