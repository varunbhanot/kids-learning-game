import { describe, it, expect } from 'vitest';
import { createSubject } from '../src/engine/adaptive.js';
import {
  farmOrder, FARM_KINDS, numberChoices, comparePrompt, addPrompt, takePrompt, patternPrompt, shapePrompt, SHAPE_KINDS,
} from '../src/engine/numeracy.js';
import { buildFarmPrompt } from '../src/activities/farm.js';
import { STRINGS } from '../src/data/strings.js';
import { PHRASES } from '../src/data/variety.js';
import { numberWord, EN_WORDS, HI_WORDS } from '../src/data/numbers.js';
import { loadSettings } from '../src/engine/settings.js';

function lcg(seed = 11) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const distinct = (list) => new Set(list).size === list.length;

// Piece C check: "sums stay within 9, take-aways never go below zero, and choices are distinct and include the answer".
describe('adding and taking away stay within 9', () => {
  it('every addition keeps its sum at most 9, and its choices are distinct numerals that include the answer', () => {
    const rng = lcg();
    for (const key of farmOrder('add')) {
      for (let i = 0; i < 40; i++) {
        const q = addPrompt(key, rng);
        expect(q.a + q.b).toBeLessThanOrEqual(9);
        expect(q.a).toBeGreaterThanOrEqual(1);
        expect(q.b).toBeGreaterThanOrEqual(1);
        expect(q.choices).toHaveLength(3);
        expect(distinct(q.choices)).toBe(true);
        expect(q.choices).toContain(q.a + q.b);
        expect(Math.min(...q.choices)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...q.choices)).toBeLessThanOrEqual(9);
      }
    }
  });

  it('every take-away ends at zero or more, and lists 5 - 2 as 3', () => {
    const rng = lcg();
    expect(takePrompt('5-2', rng).answer).toBe(3);
    expect(takePrompt('4-4', rng).answer).toBe(0);
    for (const key of farmOrder('take')) {
      const q = takePrompt(key, rng);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.a).toBeLessThanOrEqual(9);
      expect(q.b).toBeLessThanOrEqual(q.a);
      expect(distinct(q.choices)).toBe(true);
      expect(q.choices).toContain(q.answer);
    }
  });

  it('adding opens with 1 + 1 and takes away "nothing left" last', () => {
    expect(farmOrder('add').slice(0, 3)).toEqual(['1+1', '1+2', '2+1']);
    expect(farmOrder('take').slice(0, 3)).toEqual(['2-1', '3-1', '3-2']);
    expect(farmOrder('take').slice(-9).every((k) => k.split('-')[0] === k.split('-')[1])).toBe(true);
  });
});

describe('number choices', () => {
  it('stay distinct, include the answer and keep inside the range, even at the edges', () => {
    const rng = lcg(3);
    for (const [answer, lo, hi] of [[0, 0, 9], [9, 0, 9], [1, 1, 9], [100, 1, 100], [10, 1, 10]]) {
      const c = numberChoices(answer, 3, lo, hi, rng);
      expect(c).toHaveLength(3);
      expect(distinct(c)).toBe(true);
      expect(c).toContain(answer);
      expect(Math.min(...c)).toBeGreaterThanOrEqual(lo);
      expect(Math.max(...c)).toBeLessThanOrEqual(hi);
    }
  });
});

describe('more or less', () => {
  it('groups are never equal, stay within 9, and the target side holds the larger group for "more" and the smaller for "fewer"', () => {
    const rng = lcg(5);
    for (const larger of farmOrder('compare')) {
      for (let i = 0; i < 30; i++) {
        const q = comparePrompt(larger, rng);
        const [l, r] = [q.counts.left, q.counts.right];
        expect(l).not.toBe(r);
        expect(Math.max(l, r)).toBe(larger);
        expect(Math.min(l, r)).toBeGreaterThanOrEqual(1);
        const other = q.target === 'left' ? 'right' : 'left';
        expect(q.ask === 'more' ? q.counts[q.target] > q.counts[other] : q.counts[q.target] < q.counts[other]).toBe(true);
      }
    }
  });
});

describe('patterns and shapes', () => {
  it('shows two full repeats, so the next bead is certain and the choices are distinct beads', () => {
    const rng = lcg(9);
    for (const kind of farmOrder('pattern')) {
      for (let i = 0; i < 30; i++) {
        const q = patternPrompt(kind, rng);
        const unit = q.seq.slice(0, kind.length);
        expect(new Set(unit).size).toBe(new Set(kind).size);
        expect(q.seq.length).toBeGreaterThanOrEqual(kind.length * 2);
        expect(q.answer).toBe(unit[q.seq.length % kind.length]);
        expect(q.seq.every((b, j) => b === unit[j % kind.length])).toBe(true);
        expect(q.choices).toHaveLength(3);
        expect(distinct(q.choices)).toBe(true);
        expect(q.choices).toContain(q.answer);
      }
    }
  });

  it('a shape hunt hides 2 or 3 of the target among 6 tiles of other shapes, at different sizes and turns', () => {
    const rng = lcg(13);
    const turns = new Set();
    const scales = new Set();
    for (let i = 0; i < 60; i++) {
      const q = shapePrompt('circle', ['circle', 'square', 'triangle'], rng);
      expect(q.tiles).toHaveLength(6);
      expect([2, 3]).toContain(q.targets.length);
      expect(q.tiles.filter((t) => t.kind === 'circle').map((t) => t.id).sort()).toEqual([...q.targets].sort());
      expect(q.tiles.filter((t) => t.kind !== 'circle').every((t) => ['square', 'triangle'].includes(t.kind))).toBe(true);
      q.tiles.forEach((t) => { turns.add(Math.round(t.turn / 90)); scales.add(Math.round(t.scale * 4)); });
    }
    expect(turns.size).toBeGreaterThan(2);
    expect(scales.size).toBeGreaterThan(1);
  });
});

describe('the number range the grown-up sets', () => {
  it('counting reaches 10 under a cap of 10, 20 under 20 and never past 20 when the cap is 100', () => {
    expect(farmOrder('feed', 10).at(-1)).toBe(10);
    expect(farmOrder('feed', 20).at(-1)).toBe(20);
    expect(farmOrder('feed', 100).at(-1)).toBe(20);
  });

  it('numerals start at 1 to 9, then 10 up to the cap', () => {
    expect(farmOrder('numeral', 20).slice(0, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(farmOrder('numeral', 20).at(-1)).toBe(20);
    expect(farmOrder('numeral', 100).at(-1)).toBe(100);
  });

  it('a prompt never asks past a cap that was lowered after she met bigger numbers', () => {
    const rng = lcg(21);
    const sub = createSubject(farmOrder('numeral', 100));
    sub.introduced.push(50, 99);
    sub.items[50] = { step: 0, seen: 0, right: 0, missed: 0 };
    sub.items[99] = { step: 0, seen: 0, right: 0, missed: 0 };
    for (let i = 0; i < 60; i++) {
      const spec = buildFarmPrompt('numeral', sub, { lang: 'en', T: STRINGS.en, cap: 10, rng });
      expect(spec.subjectId).toBeLessThanOrEqual(10);
      expect(spec.cards.filter((c) => c.text).map((c) => Number(c.text)).every((n) => n <= 10)).toBe(true);
    }
  });

  it('the cap is a saved setting that only accepts the offered values and defaults to 100', () => {
    const store = (v) => ({ getItem: () => JSON.stringify(v) });
    expect(loadSettings(store({})).numberCap).toBe(100);
    expect(loadSettings(store({ numberCap: 10 })).numberCap).toBe(10);
    expect(loadSettings(store({ numberCap: 7 })).numberCap).toBe(100);
  });
});

describe('every farm prompt is playable', () => {
  const env = (cap) => ({ lang: 'en', T: STRINGS.en, cap, rng: lcg(2), w: 1180, h: 820 });
  it('each activity builds cards whose ids are distinct, with an answer card the child can tap', () => {
    for (const kind of FARM_KINDS) {
      for (const cap of [10, 20, 100]) {
        const sub = createSubject(farmOrder(kind, cap));
        for (let i = 0; i < 30; i++) {
          const spec = buildFarmPrompt(kind, sub, env(cap));
          const ids = spec.cards.map((c) => c.id);
          expect(distinct(ids)).toBe(true);
          expect(spec.parts.length).toBeGreaterThan(0);
          if (spec.round) {
            expect(spec.round.optionIds).toContain(spec.round.targetId);
            const tappable = spec.cards.filter((c) => !c.still).map((c) => c.id);
            expect(tappable.sort()).toEqual([...spec.round.optionIds].sort());
          }
        }
      }
    }
  });

  it('the Hindi sentences cover every English farm sentence, and the number names cover 0 to 100', () => {
    expect(Object.keys(STRINGS.hi.farm).sort()).toEqual(Object.keys(STRINGS.en.farm).sort());
    expect(Object.keys(STRINGS.hi.farm.shapeNames).sort()).toEqual([...SHAPE_KINDS].sort());
    expect(EN_WORDS).toHaveLength(101);
    expect(HI_WORDS).toHaveLength(101);
    expect(numberWord(3, 'hi')).toBe('तीन');
    expect(numberWord(3, 'en')).toBe('three');
    expect(numberWord(35, 'en')).toBe('thirty-five');
    expect(numberWord(101, 'en')).toBe('101');
  });
});

// Fake of what the page gives a tap handler; it only records.
function fakeApi() {
  const log = { moved: [], glowed: [], wiggled: [], bloomed: [], said: [], won: null };
  return {
    log,
    world: {
      moveCard: (id) => log.moved.push(id), glow: (id) => log.glowed.push(id), wiggle: (id) => log.wiggled.push(id), bloom: (id) => log.bloomed.push(id),
    },
    say: (parts) => log.said.push(parts.map((p) => p.text).join(' ')),
    succeed: (misses) => { log.won = misses; },
  };
}

describe('feeding the bunny: counting aloud and checking the count', () => {
  const make = (rngSeed) => {
    const sub = createSubject(farmOrder('feed', 20));
    return buildFarmPrompt('feed', sub, { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(rngSeed), w: 1180, h: 820 });
  };

  it('Mithu says each number as a banana is given, and giving exactly the asked count then tapping the bunny wins first time', () => {
    const spec = make(4);
    const { need } = spec.view();
    const api = fakeApi();
    for (let i = 0; i < need; i++) spec.tap(`b${i}`, api);
    expect(api.log.said).toEqual(EN_WORDS.slice(1, need + 1));
    spec.tap('bunny', api);
    expect(api.log.won).toBe(0);
  });

  it('too few bananas is a gentle miss: they go back to the tray, the prompt is repeated, and after two misses the right bananas glow', () => {
    const spec = make(4);
    const { need } = spec.view();
    const api = fakeApi();
    spec.tap('b0', api);
    spec.tap('bunny', api);
    expect(api.log.won).toBeNull();
    expect(api.log.moved).toEqual(['b0', 'b0']);
    expect(PHRASES.en.tryAgain.some((x) => api.log.said.at(-1).includes(x))).toBe(true);
    expect(api.log.glowed).toEqual([]);
    spec.tap('bunny', api);
    expect(api.log.glowed).toEqual(Array.from({ length: need }, (_, i) => `b${i}`));
    for (let i = 0; i < need; i++) spec.tap(`b${i}`, api);
    spec.tap('bunny', api);
    expect(api.log.won).toBe(2);
  });

  it('too many bananas also goes back to the tray and counts as a miss', () => {
    const spec = make(4);
    const { need } = spec.view();
    const api = fakeApi();
    for (let i = 0; i < need + 1; i++) spec.tap(`b${i}`, api);
    spec.tap('bunny', api);
    expect(api.log.won).toBeNull();
    expect(spec.view().given).toBe(0);
    expect(spec.view().misses).toBe(1);
  });
});

describe('the shape hunt tap handler', () => {
  const make = () => buildFarmPrompt('shape', createSubject(farmOrder('shape')), { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(8), w: 1180, h: 820 });

  it('finishing needs every target, a wrong tile wiggles and repeats, and after two misses the missing ones glow', () => {
    const spec = make();
    const { targets, tiles } = spec.view();
    const wrong = tiles.find((t) => !targets.includes(t));
    const api = fakeApi();
    spec.tap(targets[0], api);
    expect(api.log.won).toBeNull();
    spec.tap(wrong, api);
    expect(api.log.wiggled).toEqual([wrong]);
    expect(api.log.glowed).toEqual([]);
    spec.tap(wrong, api);
    expect(api.log.glowed).toEqual(targets.slice(1));
    for (const t of targets.slice(1)) spec.tap(t, api);
    expect(api.log.won).toBe(2);
  });

  it('tapping a found shape again does nothing', () => {
    const spec = make();
    const { targets } = spec.view();
    const api = fakeApi();
    spec.tap(targets[0], api);
    spec.tap(targets[0], api);
    expect(spec.view().found).toEqual([targets[0]]);
    expect(api.log.bloomed).toEqual([targets[0]]);
  });
});
