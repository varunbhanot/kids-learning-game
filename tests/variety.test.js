// Intent: the approved plan's Part 2, "give each question many faces" - 3 phrasings for every question, try-again,
// glow and cheer line in English and Hindi; 3 to 4 picture words per letter; farm scenes that rotate; and the same
// item asked twice in a row gets a different phrasing or picture.
import { describe, it, expect, beforeEach } from 'vitest';
import { PHRASES, phrase, pictureWord, feedSay } from '../src/data/variety.js';
import { PICTURE_WORDS, ABC_ORDER } from '../src/data/phonics.js';
import { SCENES, FEED_SCENES, ADD_SCENES, TAKE_SCENES, THINGS } from '../src/data/scenes.js';
import { rotator } from '../src/engine/rotate.js';
import { createSubject, STEADY } from '../src/engine/adaptive.js';
import { buildFarmPrompt } from '../src/activities/farm.js';
import { FARM_KINDS, farmOrder } from '../src/engine/numeracy.js';
import { pondPrompt } from '../src/activities/pond.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { STRINGS } from '../src/data/strings.js';

const lcg = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
beforeEach(() => rotator.reset());

const subjectOf = (ids) => {
  const sub = createSubject(ids);
  for (const id of ids) { sub.introduced.includes(id) || sub.introduced.push(id); sub.items[id] ??= { step: 0, seen: 0, right: 0, missed: 0 }; }
  return sub;
};

describe('phrasings', () => {
  const keys = Object.keys(PHRASES.en);
  it('English and Hindi have the same keys, each with at least three distinct phrasings', () => {
    expect(Object.keys(PHRASES.hi).sort()).toEqual([...keys].sort());
    for (const lang of ['en', 'hi']) for (const key of keys) {
      expect(new Set(PHRASES[lang][key]).size, `${lang} ${key}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('every phrasing with a gap has exactly one, and none is left unfilled when spoken', () => {
    for (const lang of ['en', 'hi']) for (const key of ['findNumber', 'shape']) {
      for (const text of PHRASES[lang][key]) expect(text.split('{x}'), `${lang} ${key}`).toHaveLength(2);
    }
    expect(phrase('en', 'findNumber', lcg(1), 'seven')).toMatch(/seven/);
    expect(phrase('hi', 'shape', lcg(2), 'गोला')).not.toContain('{x}');
  });
  it('a question is never worded the same way twice in a row, with any random draw', () => {
    for (const lang of ['en', 'hi']) for (const key of keys) {
      for (const seed of [1, 2, 3]) {
        rotator.reset();
        const rng = lcg(seed);
        let prev = null;
        for (let i = 0; i < 60; i++) {
          const said = phrase(lang, key, rng);
          expect(said, `${lang} ${key} #${i}`).not.toBe(prev);
          prev = said;
        }
      }
    }
  });
  it('even a draw that always lands on the same spot gives a different phrasing the next time', () => {
    const first = phrase('en', 'tryAgain', () => 0);
    expect(phrase('en', 'tryAgain', () => 0)).not.toBe(first);
  });
  it('every phrasing is eventually used', () => {
    const rng = lcg(9);
    const seen = new Set(Array.from({ length: 200 }, () => phrase('hi', 'cheer', rng)));
    expect([...seen].sort()).toEqual([...PHRASES.hi.cheer].sort());
  });
});

describe('picture words', () => {
  const BANNED = ['snake', 'spider', 'shark', 'gun', 'knife', 'sword', 'ghost', 'witch', 'devil', 'bacon', 'ham', 'sausage', 'steak', 'coke', 'lego'];
  it('has 3 to 4 words for every letter except the few with only that many true first sounds, each starting with the letter', () => {
    for (const l of ABC_ORDER) {
      if (l === 'x') { expect(PICTURE_WORDS.x).toBeUndefined(); continue; }
      const list = PICTURE_WORDS[l];
      expect(list.length, l).toBeGreaterThanOrEqual(2);
      expect(list.length, l).toBeLessThanOrEqual(4);
      for (const w of list) { expect(w.word.startsWith(l), `${l} ${w.word}`).toBe(true); expect(w.icon, w.word).toBeTruthy(); expect(BANNED).not.toContain(w.word); }
    }
    expect(ABC_ORDER.filter((l) => PICTURE_WORDS[l]?.length >= 3).length).toBeGreaterThanOrEqual(22);
    expect(PICTURE_WORDS.s.map((w) => w.word)).toEqual(['sun', 'sock', 'star', 'spoon']);
  });
  it('no two words share an emoji, so a card never matches two letters', () => {
    const icons = Object.values(PICTURE_WORDS).flat().map((w) => w.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });
  it('the same letter twice in a row gets a different picture word', () => {
    for (const l of ABC_ORDER.filter((x) => PICTURE_WORDS[x])) {
      const rng = lcg(l.charCodeAt(0));
      let prev = null;
      for (let i = 0; i < 20; i++) {
        const w = pictureWord(l, rng).word;
        expect(w, `${l} #${i}`).not.toBe(prev);
        prev = w;
      }
    }
    expect(pictureWord('x').word).toBe('box');
  });
});

describe('farm scenes', () => {
  it('six themed things rotate, none with a brand, fear or meat, and the two animals join adding and taking away', () => {
    expect(THINGS.map((s) => s.id)).toEqual(['star', 'apple', 'carrot', 'shell', 'flower', 'cupcake']);
    expect(ADD_SCENES).toContain(SCENES.duck);
    expect(TAKE_SCENES).toContain(SCENES.bird);
    expect(new Set(Object.values(SCENES).map((s) => s.icon)).size).toBe(Object.keys(SCENES).length);
    expect(FEED_SCENES).toHaveLength(6);
  });
  it.each(FARM_KINDS)('%s: asking the same number twice in a row changes the scene or the words', (kind) => {
    const order = farmOrder(kind, 100);
    const sub = subjectOf(order.slice(0, 1));
    const only = (id) => ({ ...sub, introduced: [id] });
    for (const lang of ['en', 'hi']) {
      for (const [seed, id] of [[1, order[0]], [2, order[0]]]) {
        rotator.reset();
        const vrng = lcg(seed);
        const spoken = (spec) => JSON.stringify([spec.parts.map((p) => p.text), spec.cards.map((c) => c.icon ?? c.text ?? '')]);
        let prev = null;
        for (let i = 0; i < 30; i++) {
          const spec = buildFarmPrompt(kind, only(id), { lang, T: STRINGS[lang], cap: 20, rng: lcg(3), vrng, w: 1180, h: 820 });
          const now = spoken(spec);
          if (['feed', 'numeral', 'compare', 'add', 'take', 'pattern', 'shape'].includes(kind)) expect(now, `${kind} ${lang} #${i}`).not.toBe(prev);
          prev = now;
        }
      }
    }
  });
  it('feeding says the lead, the number, the noun and a tail whose taker matches the scene', () => {
    const apple = FEED_SCENES.find((s) => s.id === 'apple');
    const star = FEED_SCENES.find((s) => s.id === 'star');
    expect(feedSay('en', apple, 3, () => 0).map((p) => p.text)).toEqual(['The bunny is hungry. Please give', 'three', 'apples', 'Count with me, then tap the bunny.']);
    expect(feedSay('en', star, 1, () => 0).map((p) => p.text)).toEqual(['The little fairy needs some magic. Please give', 'one', 'star', 'Count with me, then tap the fairy.']);
  });
});

describe('pond prompts', () => {
  const akshar = subjectOf(AKSHAR_ORDER);
  it('the same akshar twice in a row shows a different picture word', () => {
    const one = { ...akshar, introduced: ['क'] };
    let prev = null;
    for (let i = 0; i < 30; i++) {
      const p = pondPrompt('catch', { akshar: one, hi: true, vrng: lcg(i + 1) });
      const said = p.parts.map((x) => x.text).join(' ');
      expect(said, `#${i}`).not.toBe(prev);
      prev = said;
    }
  });
  it('first sound shows the akshar picture word that rotates, with the right one among three different pictures', () => {
    const one = { ...akshar, introduced: ['स', 'ब', 'र'] };
    const icons = new Set();
    for (let i = 0; i < 60; i++) {
      const p = pondPrompt('first', { akshar: one, hi: true, rng: lcg(i + 3), vrng: lcg(i + 7) });
      if (p.kind === 'catch') continue;
      expect(new Set(p.cards.map((c) => c.icon)).size).toBe(3);
      icons.add(p.cards.find((c) => c.id === p.target).icon);
    }
    expect(icons.size).toBeGreaterThan(3);
  });
});

describe('cheer', () => {
  it('a right answer is not cheered the same way twice running', () => {
    for (const lang of ['en', 'hi']) {
      const rng = lcg(4);
      let prev = null;
      for (let i = 0; i < 40; i++) { const c = phrase(lang, 'cheer', rng); expect(c).not.toBe(prev); prev = c; }
    }
  });
});
