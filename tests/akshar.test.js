import { describe, it, expect } from 'vitest';
import { SWAR, CONJUNCTS, VYANJAN_ORDER, AKSHAR_ORDER, AKSHAR, AKSHAR_WORDS, JOIN_WORDS, MATRA_WORDS, eligibleWords, soundsAlike } from '../src/data/akshar.js';
import { AKSHAR_STROKES } from '../src/data/akshar-strokes.js';
import { guidePoints, isTraced, coverage } from '../src/activities/trace.js';
import { createSubject, recordPrompt, STEADY, newItem } from '../src/engine/adaptive.js';
import { pondPrompt, pondOpen, syllables, romanSyllable, JOIN_UNLOCK_STEADY } from '../src/activities/pond.js';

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
  // Intent (variety pack): 2 to 3 picture words per akshar where common words exist, each starting with the akshar.
  it('every akshar with a first-sound picture has its original word first, and every picture word starts with it', () => {
    for (const a of AKSHAR_ORDER) {
      if (!AKSHAR[a].first) { expect(AKSHAR_WORDS[a], a).toBeUndefined(); continue; }
      expect(AKSHAR_WORDS[a][0], a).toEqual({ word: AKSHAR[a].word, wr: AKSHAR[a].wr, icon: AKSHAR[a].icon });
      for (const w of AKSHAR_WORDS[a]) { expect(w.word.startsWith(a), `${a} ${w.word}`).toBe(true); expect(w.wr, w.word).toMatch(/^[a-z]+$/); }
    }
    const all = Object.values(AKSHAR_WORDS).flat();
    expect(new Set(all.map((w) => w.icon)).size, 'no two picture words share an emoji').toBe(all.length);
    expect(Object.values(AKSHAR_WORDS).filter((l) => l.length >= 2).length).toBeGreaterThanOrEqual(25);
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

// Intent: review finding - the guide must draw the letter, dots included, and number nothing but real strokes.
describe('tracing guides match the letters', () => {
  const near = (a, [x, y], d = 0.04) => guidePoints(a).some(([gx, gy]) => Math.hypot(gx - x, gy - y) <= d);
  const dots = (a) => AKSHAR_STROKES[a].slice(0, -1).filter((s) => s.length === 2 && Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) < 0.05);
  it('अं has its dot above the stem, अः its two dots, ङ its dot', () => {
    expect(dots('अं')).toHaveLength(1);
    expect(dots('अं')[0][0][1]).toBeLessThan(0.25);
    expect(dots('अः')).toHaveLength(2);
    expect(dots('अः')[1][0][1]).toBeGreaterThan(dots('अः')[0][0][1]);
    expect(dots('ङ')).toHaveLength(1);
    expect(dots('ङ')[0][0][0]).toBeGreaterThan(0.7);
  });
  it('the अ family has the upper curve of अ, not only its lower bowl', () => {
    // the first stroke is an arc at least 0.2 wide whose lowest point sits well above the bowl's
    const upper = (a) => {
      const [arc, bowl] = AKSHAR_STROKES[a];
      const xs = arc.map((p) => p[0]);
      return Math.max(...xs) - Math.min(...xs) >= 0.2 && Math.max(...arc.map((p) => p[1])) <= Math.max(...bowl.map((p) => p[1])) - 0.2;
    };
    for (const a of ['अ', 'आ', 'ओ', 'औ', 'अं', 'अः']) expect(upper(a), a).toBe(true);
  });
  // Intent: review finding - these guides lost a loop, bowl or tail to the font skeleton; each point
  // is read off the letter's own glyph (tools/strokes-sheet.mjs) where the old guide had no stroke.
  it.each([
    ['ल', 'left bowl', [150, 345]], ['र', 'long tail', [260, 355]], ['थ', 'top loop', [205, 135]],
    ['ध', 'top loop', [125, 52]], ['श', 'tail end', [215, 385]], ['क्ष', 'ball', [240, 290]],
    ['श्र', 'loop, right side', [240, 150]], ['भ', 'bottom curl', [150, 312]], ['द', 'ball', [335, 285]],
    ['त्र', 'lower arm tip', [95, 335]], ['ऋ', 'lower-left arm', [75, 305]], ['ह', 'lower bowl', [130, 300]],
    ['ज्ञ', 'right arc', [245, 250]],
  ])('%s guide draws its %s', (letter, _part, [x, y]) => {
    expect(near(letter, [x / 450, y / 450], 0.04)).toBe(true);
  });
  it('no stroke other than the top line lies along the top line', () => {
    for (const a of AKSHAR_ORDER) {
      const strokes = AKSHAR_STROKES[a];
      const topY = strokes.at(-1)[0][1];
      for (const s of strokes.slice(0, -1)) {
        const along = s.every(([, y]) => Math.abs(y - topY) <= 0.07) && Math.hypot(s.at(-1)[0] - s[0][0], s.at(-1)[1] - s[0][1]) >= 0.05;
        expect(along, `${a} ${JSON.stringify(s)}`).toBe(false);
      }
    }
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
  for (const id of ids) s.items[id] ??= newItem();
  // steady on two different days: what opens a gate
  ids.slice(0, steady).forEach((id) => { Object.assign(s.items[id], { step: STEADY, box: 1, due: 1, daysRight: 2 }); });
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
      expect(AKSHAR_WORDS[p.target].map((w) => w.icon)).toContain(p.cards.find((c) => c.id === p.target).icon);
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

// Intent: captain's choice on the review - say the word until she knows it, then letters only.
describe('joining letters', () => {
  const akshar = createSubject(AKSHAR_ORDER);
  const words = ['जल', 'घर', 'नल'];
  const sub = (steady) => { const s = createSubject(words); words.forEach((w, i) => { s.items[w].step = i < steady ? STEADY : 0; }); return s; };
  const spokenTexts = (p) => p.parts.map((x) => x.text);
  it('a word she does not know yet is said whole, and nothing is named after her tap', () => {
    const p = pondPrompt('join', { akshar, join: sub(0), hi: true });
    expect(spokenTexts(p)).toContain(p.target);
    expect(p.afterWord).toBeNull();
  });
  it('a steady word is said as letters only and named after her tap', () => {
    const p = pondPrompt('join', { akshar, join: sub(3), hi: true });
    expect(spokenTexts(p)).not.toContain(p.target);
    expect(spokenTexts(p)).toEqual(expect.arrayContaining(syllables(p.target)));
    expect(p.afterWord).toEqual({ text: p.target, lang: 'hi' });
  });
  it('without a Hindi voice the letters are said in roman and the word is named after her tap', () => {
    const p = pondPrompt('join', { akshar, join: sub(3), hi: false });
    const roman = { 'जल': ['ja', 'la'], 'घर': ['gha', 'ra'], 'नल': ['na', 'la'] }[p.target];
    expect(spokenTexts(p)).toEqual(expect.arrayContaining(roman));
    expect(p.afterWord.lang).toBe('en');
    expect(p.afterWord.text).toBe(JOIN_WORDS.find((w) => w.word === p.target).wr);
  });
  // Intent: review finding - a recorded akshar is played instead of the device voice in joined words too.
  it('a recorded letter of a steady word plays its clip, the other letters keep the voice', () => {
    const laWords = createSubject(['जल', 'नल']);
    Object.values(laWords.items).forEach((i) => { i.step = STEADY; });
    const p = pondPrompt('join', { akshar, join: laWords, hi: true, clips: new Set(['ल']) });
    const [first, second] = syllables(p.target);
    const byLetter = (l) => p.parts.find((x) => x.clip === l || x.text === l);
    expect(byLetter('ल')).toEqual({ clip: 'ल', fallback: 'ल', fallbackLang: 'hi' });
    const other = [first, second].find((l) => l !== 'ल');
    expect(byLetter(other)).toEqual({ text: other, lang: 'hi' });
  });
  it('names the roman sound of an आ syllable', () => {
    expect(romanSyllable('रा')).toBe('raa');
    expect(romanSyllable('ज')).toBe('ja');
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
  // Source: KILG-40 Part 1: gates count items right on two different days, not two lucky taps on one.
  it('twelve aksharas steady on one day only do not open the words; a second day does', () => {
    const one = met(withWords, 12);
    Object.values(one.subjects.akshar.items).forEach((i) => { if (i.step === STEADY) i.daysRight = 1; });
    expect(pondOpen(one).join).toBe(false);
    Object.values(one.subjects.akshar.items).forEach((i) => { if (i.step === STEADY) i.daysRight = 2; });
    expect(pondOpen(one).join).toBe(true);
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

// Intent: review finding - a tap that is right by ear must never count as a miss.
describe('sound-alike aksharas', () => {
  const all = createSubject(AKSHAR_ORDER);
  all.introduced = AKSHAR_ORDER.slice();
  for (const id of AKSHAR_ORDER) all.items[id] ??= { step: 1, seen: 0, right: 0, missed: 0 };
  it('with a Hindi voice, अ and अं, श and ष, र and ऋ are alike', () => {
    for (const [a, b] of [['अ', 'अं'], ['श', 'ष'], ['र', 'ऋ']]) expect(soundsAlike(a, b, true)).toBe(true);
    expect(soundsAlike('अ', 'आ', true)).toBe(false);
  });
  it('without one, letters that share a roman name are alike', () => {
    for (const [a, b] of [['ट', 'त'], ['ठ', 'थ'], ['ड', 'द'], ['ढ', 'ध'], ['श', 'ष']]) expect(soundsAlike(a, b, false)).toBe(true);
  });
  it('no prompt offers an alike distractor, over every target and both voices', () => {
    for (const hi of [true, false]) for (const kind of ['catch', 'first']) for (let seed = 1; seed <= 150; seed++) {
      const p = pondPrompt(kind, { akshar: all, hi, rng: lcg(seed) });
      for (const c of p.cards) if (c.id !== p.target) expect(soundsAlike(c.id, p.target, hi), `${p.target} vs ${c.id}`).toBe(false);
    }
  });
});

// Intent: review finding - 'X से word' is said only when the word starts with X; recorded clips replace the voice.
describe('what Mithu says for an akshar', () => {
  const only = (ids) => { const s = createSubject(ids); s.introduced = ids.slice(); return s; };
  it('says ङ alone, since पतङ्ग does not start with it, and प with its word', () => {
    const ng = pondPrompt('catch', { akshar: only(['ङ']), hi: true });
    expect(ng.parts.map((x) => x.text)).toContain('ङ');
    expect(ng.parts.map((x) => x.text).join(' ')).not.toContain('से पतङ्ग');
    const trace = pondPrompt('htrace', { akshar: only(['ङ']), hi: true });
    expect(trace.parts.map((x) => x.text)).toContain('ङ');
    const pa = pondPrompt('htrace', { akshar: only(['प']), hi: true });
    expect(pa.parts.map((x) => x.text).some((x) => ['प से पतंग', 'प से पेड़', 'प से पत्ता'].includes(x))).toBe(true);
  });
  it('plays a recorded clip for the akshar, with the voice as its fallback', () => {
    const p = pondPrompt('catch', { akshar: only(['क']), hi: true, clips: new Set(['क']) });
    expect(p.parts[1]).toMatchObject({ clip: 'क', fallback: 'क', fallbackLang: 'hi' });
    const q = pondPrompt('first', { akshar: only(['क']), hi: false, clips: new Set(['क']) });
    expect(q.parts[1]).toMatchObject({ clip: 'क', fallback: 'ka', fallbackLang: 'en' });
  });
});
