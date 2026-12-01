import { describe, it, expect } from 'vitest';
import { SWAR, CONJUNCTS, VYANJAN_ORDER, AKSHAR_ORDER, AKSHAR, JOIN_WORDS, MATRA_WORDS, eligibleWords } from '../src/data/akshar.js';
import { AKSHAR_STROKES } from '../src/data/akshar-strokes.js';
import { guidePoints, isTraced, coverage } from '../src/activities/trace.js';
import { createSubject, recordPrompt, STEADY } from '../src/engine/adaptive.js';
import { pondPrompt, pondOpen, syllables, JOIN_UNLOCK_STEADY } from '../src/activities/pond.js';

// Intent: approved piece B - 13 swar, then 33 vyanjan plus क्ष त्र ज्ञ श्र; every akshar has a word and a picture.
describe('akshar content', () => {
  it('has 13 swar, 33 vyanjan and 4 conjuncts, each once', () => {
    expect(SWAR).toHaveLength(13);
    expect(VYANJAN_ORDER).toHaveLength(33);
    expect(CONJUNCTS).toEqual(['क्ष', 'त्र', 'ज्ञ', 'श्र']);
    expect(new Set(AKSHAR_ORDER).size).toBe(50);
    expect(AKSHAR_ORDER.slice(0, 13)).toEqual(SWAR);
    expect(AKSHAR_ORDER.slice(-4)).toEqual(CONJUNCTS);
  });
  it('gives every akshar a word, a picture and a roman spelling', () => {
    for (const a of AKSHAR_ORDER) {
      const row = AKSHAR[a];
      expect(row?.word, a).toBeTruthy();
      expect(row?.icon, a).toBeTruthy();
      expect(row?.r, a).toMatch(/^[a-z]+$/);
      expect(row?.wr, a).toMatch(/^[a-z]+$/);
    }
  });
  it('a first-sound word really starts with its akshar, and no two first-sound pictures match', () => {
    const first = AKSHAR_ORDER.filter((a) => AKSHAR[a].first);
    for (const a of first) expect(AKSHAR[a].word.startsWith(a), a).toBe(true);
    const icons = first.map((a) => AKSHAR[a].icon);
    expect(new Set(icons).size).toBe(icons.length);
  });
  it('every join and आ word is made only of aksharas that exist, and has distinct pictures', () => {
    for (const w of [...JOIN_WORDS, ...MATRA_WORDS]) for (const l of w.letters) expect(AKSHAR_ORDER, w.word).toContain(l);
    for (const list of [JOIN_WORDS, MATRA_WORDS]) expect(new Set(list.map((w) => w.icon)).size).toBe(list.length);
    for (const w of JOIN_WORDS) expect([...w.word]).toHaveLength(2);
    for (const w of MATRA_WORDS) expect(w.word).toContain('ा');
  });
  it('a word is offered only when every letter of it has been met', () => {
    expect(eligibleWords(JOIN_WORDS, new Set(['ज', 'ल', 'क'])).map((w) => w.word)).toEqual(['जल']);
    expect(eligibleWords(MATRA_WORDS, new Set(['र', 'ज'])).map((w) => w.word)).toEqual([]);
    expect(eligibleWords(MATRA_WORDS, new Set(['र', 'ज', 'आ'])).map((w) => w.word)).toEqual(['राजा']);
  });
  it('splits words into their sounds', () => {
    expect(syllables('जल')).toEqual(['ज', 'ल']);
    expect(syllables('राजा')).toEqual(['रा', 'जा']);
    expect(syllables('पापा')).toEqual(['पा', 'पा']);
  });
});

describe('tracing akshar (approved piece B: top line drawn last)', () => {
  it('every akshar has strokes and ends with a flat top line', () => {
    for (const a of AKSHAR_ORDER) {
      const strokes = AKSHAR_STROKES[a];
      expect(strokes?.length, a).toBeGreaterThanOrEqual(2);
      const top = strokes.at(-1);
      expect(top, a).toHaveLength(2);
      expect(Math.abs(top[0][1] - top[1][1]), a).toBeLessThan(0.02);
      expect(top[1][0] - top[0][0], a).toBeGreaterThan(0.1);
    }
  });
  it('following the whole guide counts, the top line alone or half of the letter does not', () => {
    for (const a of AKSHAR_ORDER) {
      const strokes = AKSHAR_STROKES[a];
      expect(isTraced(a, guidePoints(a)), a).toBe(true);
      expect(isTraced(a, guidePoints(a).filter((_, i, all) => i < all.length / 2)), a).toBe(false);
      const topOnly = [[...strokes.at(-1)[0]], [...strokes.at(-1)[1]], [(strokes.at(-1)[0][0] + strokes.at(-1)[1][0]) / 2, strokes.at(-1)[0][1]]];
      expect(coverage(a, topOnly), a).toBeLessThan(0.5);
    }
  });
});

const steadyIds = (ids, steady) => {
  const s = createSubject(ids);
  s.introduced = ids.slice();
  for (const id of ids) s.items[id] ??= { step: 0, seen: 0, right: 0, missed: 0 };
  ids.slice(0, steady).forEach((id) => { s.items[id].step = STEADY; });
  return s;
};
const lcg = (seed = 3) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe('pond prompts', () => {
  const akshar = createSubject(AKSHAR_ORDER);
  it('catch the letter: three different Devanagari cards including the answer, spoken in Hindi', () => {
    for (let i = 0; i < 40; i++) {
      const p = pondPrompt('catch', { akshar, hi: true, rng: lcg(i + 1) });
      expect(p.cards).toHaveLength(3);
      expect(new Set(p.cards.map((c) => c.id)).size).toBe(3);
      expect(p.cards.map((c) => c.id)).toContain(p.target);
      expect(p.parts.every((x) => x.lang === 'hi')).toBe(true);
    }
  });
  it('first sound: the right picture is among three different pictures and the answer starts with the akshar', () => {
    for (let i = 0; i < 40; i++) {
      const p = pondPrompt('first', { akshar, hi: true, rng: lcg(i + 9) });
      if (p.kind === 'catch') continue;
      expect(new Set(p.cards.map((c) => c.icon)).size).toBe(3);
      expect(p.cards.find((c) => c.id === p.target).icon).toBe(AKSHAR[p.target].icon);
      expect(AKSHAR[p.target].word.startsWith(p.target)).toBe(true);
    }
  });
  it('first sound falls back to catching the letter when the akshar has no picture word', () => {
    const only = createSubject(['ङ', 'ञ', 'ण']);
    expect(pondPrompt('first', { akshar: only, hi: true }).kind).toBe('catch');
  });
  it('without a Hindi voice every part goes to the English voice in roman letters', () => {
    for (const kind of ['catch', 'first', 'htrace']) {
      const p = pondPrompt(kind, { akshar, hi: false, rng: lcg(5) });
      for (const part of p.parts) {
        expect(part.lang).toBe('en');
        expect(part.text).not.toMatch(/[ऀ-ॿ]/);
      }
    }
  });
  it('join words: three different word pictures with the answer, and the written word shown', () => {
    const met = new Set(['ज', 'ल', 'घ', 'र', 'न']);
    const ids = eligibleWords(JOIN_WORDS, met).map((w) => w.word);
    expect(ids).toEqual(['जल', 'घर', 'नल']);
    const join = createSubject(ids);
    const p = pondPrompt('join', { akshar, join, hi: true, rng: lcg(2) });
    expect(p.cards.map((c) => c.id).sort()).toEqual([...ids].sort());
    expect(p.wordBar).toBe(p.target);
    expect(p.parts.map((x) => x.text)).toContain(p.target);
  });
});

describe('what wakes up in the pond', () => {
  const met = (ids, steady) => ({ subjects: { akshar: steadyIds(ids, steady) }, stickers: [], sinceSticker: 0 });
  const withWords = AKSHAR_ORDER.slice(0, 13 + 14); // all swar and the first 14 consonants
  it('two-letter words sleep until 12 aksharas are steady', () => {
    expect(JOIN_UNLOCK_STEADY).toBe(12);
    expect(pondOpen(met(withWords, 11)).join).toBe(false);
    expect(pondOpen(met(withWords, 12)).join).toBe(true);
  });
  it('two-letter words sleep until three of them can be made from met letters', () => {
    expect(pondOpen(met(AKSHAR_ORDER.slice(0, 15), 15)).join).toBe(false);
  });
  it('आ words sleep until four two-letter words are steady', () => {
    const base = { subjects: { akshar: steadyIds(withWords, 20) }, stickers: [], sinceSticker: 0 };
    const words = JOIN_WORDS.map((w) => w.word);
    expect(pondOpen({ ...base, subjects: { ...base.subjects, join: steadyIds(words, 3) } }).matra).toBe(false);
    expect(pondOpen({ ...base, subjects: { ...base.subjects, join: steadyIds(words, 4) } }).matra).toBe(true);
  });
  it('recording a right answer moves an akshar forward like any other item', () => {
    const s = createSubject(AKSHAR_ORDER);
    recordPrompt(s, 'अ', 0, AKSHAR_ORDER);
    expect(s.items['अ'].step).toBe(1);
  });
});
