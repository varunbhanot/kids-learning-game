import { describe, it, expect } from 'vitest';
import { createSubject, pickNext, recordPrompt, daysRightCount } from '../src/engine/adaptive.js';
import { freshProgress, subjectOf, loadProgress, saveProgress } from '../src/engine/progress.js';
import { RUNGS, rungsOf, rungByKind, rungOrder, rungOpen, rungVisible, openRungs, unannounced, OPEN_AFTER } from '../src/engine/ladder.js';
import {
  farmOrder, neighbourPrompt, samePrompt, barPrompt, picturePrompt, tensPrompt, skipPrompt, addPrompt, takePrompt,
  LADDER_FARM_KINDS, SHAPE_OBJECTS, SHAPE_KINDS, LENGTH_KINDS, splitOp,
} from '../src/engine/numeracy.js';
import { buildFarmPrompt } from '../src/activities/farm.js';
import { gardenRungPrompt, GARDEN_RUNG_KINDS } from '../src/activities/garden.js';
import { pondPrompt, POND_RUNG_KINDS, romanSyllable } from '../src/activities/pond.js';
import { STRINGS } from '../src/data/strings.js';
import { BLEND_WORDS, DIGRAPHS, DIGRAPH_WORDS, TRICKY_WORDS, ENGLISH_PHRASES, JOLLY_ORDER } from '../src/data/phonics.js';
import { AKSHAR, AKSHAR_ORDER, WORDS2, WORDS3, MATRA_SHORT_WORDS, MATRA_LONG_WORDS, HINDI_PHRASES, JOIN_WORDS, MATRA_WORDS, syllables } from '../src/data/akshar.js';
import { fixedLines, rungLines, resolveClips, clipKey } from '../src/audio/lines.js';
import { readFileSync } from 'node:fs';

// Source: KILG-40 Part 3 (skill-ladder). A rung opens when 12 items of the rung before it (all of them, if fewer)
// are right on two different days; Class 1 rungs follow the UKG ones, each opening only after the one before.

function lcg(seed = 11) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const distinct = (list) => new Set(list).size === list.length;
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

// Plays a subject through the real engine, right first time, on each of the given days until every item has been
// introduced and right on each of those days. Mirrors what the saves of a child who played those days hold.
function play(progress, name, order, days, seed = 3) {
  const sub = subjectOf(progress, name, order);
  const rng = lcg(seed);
  for (const day of days) {
    const seenToday = new Set();
    for (let i = 0; i < 4000 && !(order.every((id) => seenToday.has(id) && sub.items[id])); i++) {
      const { id } = pickNext(sub, rng, day);
      recordPrompt(sub, id, 0, order, { day });
      seenToday.add(id);
    }
  }
  return sub;
}
const ctx = (progress, cap = 100) => ({ progress, cap });

describe('a rung opens once 12 items of the rung before are right on two different days', () => {
  it('nothing is open on a fresh save, and no door is shown before she has begun the rung before', () => {
    const progress = freshProgress();
    expect(openRungs(ctx(progress))).toEqual([]);
    expect(RUNGS.filter((r) => rungVisible(r, ctx(progress)))).toEqual([]);
  });

  it('the first Sound Garden rung needs 12 of the 20 blend words right on two days, not 11, and not on one day', () => {
    const blendOrder = BLEND_WORDS.map((w) => w.word);
    const phonicsAll = () => { const p = freshProgress(); play(p, 'phonics', JOLLY_ORDER, [10, 11]); return p; };
    const read = rungByKind('read');

    const twoDays = phonicsAll();
    play(twoDays, 'blend', blendOrder, [10, 11]);
    expect(daysRightCount(twoDays.subjects.blend, 2)).toBe(20);
    expect(rungOpen(read, ctx(twoDays))).toBe(true);

    const oneDay = phonicsAll();
    play(oneDay, 'blend', blendOrder, [10]);
    expect(daysRightCount(oneDay.subjects.blend, 2)).toBe(0);
    expect(rungOpen(read, ctx(oneDay))).toBe(false);
    expect(rungVisible(read, ctx(oneDay))).toBe(true); // asleep, because she has begun the blend train

    const eleven = phonicsAll();
    play(eleven, 'blend', blendOrder, [10, 11]);
    const sub = eleven.subjects.blend;
    const done = sub.introduced.filter((id) => sub.items[id].daysRight >= 2);
    done.slice(OPEN_AFTER - 1).forEach((id) => { sub.items[id].daysRight = 1; });
    expect(daysRightCount(sub, 2)).toBe(OPEN_AFTER - 1);
    expect(rungOpen(read, ctx(eleven))).toBe(false);
  });

  it('a rung after a short list opens when all of that list are right on two days', () => {
    const progress = freshProgress();
    play(progress, 'akshar', AKSHAR_ORDER, [10, 11]);
    const join = JOIN_WORDS.map((w) => w.word);
    const sub = play(progress, 'join', join, [10]);
    expect(rungOpen(rungByKind('words2'), ctx(progress))).toBe(false);
    play(progress, 'join', join, [11]);
    expect(daysRightCount(sub, 2)).toBe(6);
    expect(rungOpen(rungByKind('words2'), ctx(progress))).toBe(true);
    // five right is not "all" of six
    sub.items[join[0]].daysRight = 1;
    expect(rungOpen(rungByKind('words2'), ctx(progress))).toBe(false);
  });

  it('Counting Farm rungs open one by one: each only after the one it follows, through to counting in jumps', () => {
    const progress = freshProgress();
    expect(rungsOf('farm').map((r) => r.kind)).toEqual(['neighbours', 'same', 'length', 'picture', 'addten', 'tens', 'skip']);
    const farmOpen = () => rungsOf('farm').filter((r) => rungOpen(r, ctx(progress))).map((r) => r.kind);
    for (const kind of ['numeral', 'compare', 'shape', 'add']) play(progress, `farm:${kind}`, farmOrder(kind), [10, 11]);
    // the first games are known, so the rungs that follow them are open; the ones after those are not yet
    expect(farmOpen()).toEqual(['neighbours', 'same', 'picture', 'addten']);
    play(progress, 'farm:same', farmOrder('same'), [10, 11]);
    expect(farmOpen()).toEqual(['neighbours', 'same', 'length', 'picture', 'addten']);
    play(progress, 'farm:addten', farmOrder('addten'), [10, 11]);
    expect(farmOpen()).toContain('tens');
    expect(farmOpen()).not.toContain('skip');
    play(progress, 'farm:tens', farmOrder('tens'), [10, 11]);
    expect(farmOpen()).toEqual(['neighbours', 'same', 'length', 'picture', 'addten', 'tens', 'skip']);
  });

  it('tens and ones waits for add and take within 20, and skip counting for tens and ones', () => {
    const progress = freshProgress();
    for (const kind of ['numeral', 'compare', 'shape', 'add']) play(progress, `farm:${kind}`, farmOrder(kind), [10, 11]);
    expect(rungOpen(rungByKind('addten'), ctx(progress))).toBe(true);
    expect(rungOpen(rungByKind('tens'), ctx(progress))).toBe(false);
    expect(rungOpen(rungByKind('skip'), ctx(progress))).toBe(false);
  });

  it('a rung is announced once: it stays announced after it is saved and loaded again', () => {
    const progress = freshProgress();
    for (const kind of ['numeral']) play(progress, `farm:${kind}`, farmOrder(kind), [10, 11]);
    expect(unannounced(ctx(progress)).map((r) => r.kind)).toEqual(['neighbours']);
    progress.woke.neighbours = true;
    const store = memory();
    saveProgress(progress, store);
    expect(unannounced(ctx(loadProgress(store)))).toEqual([]);
  });

  it('a version 2 save from before the ladder loads with nothing announced', () => {
    const store = memory();
    store.setItem('mithu.progress.v2', JSON.stringify({ version: 2, subjects: {}, stickers: ['🦄'], sinceSticker: 1 }));
    const p = loadProgress(store);
    expect(p.woke).toEqual({});
    expect(p.stickers).toEqual(['🦄']);
  });

  it('the number range lowers what Before and after offers, so a range of 10 never asks for 11', () => {
    expect(Math.max(...farmOrder('neighbours', 10).map((k) => neighbourPrompt(k).answer))).toBeLessThanOrEqual(10);
    expect(Math.max(...farmOrder('neighbours', 100).map((k) => neighbourPrompt(k).answer))).toBe(20);
  });
});

describe('Counting Farm rung prompts', () => {
  it('before, after and between give the right number, and the question shows a ? where it goes', () => {
    expect(neighbourPrompt('before:8')).toMatchObject({ answer: 7, shown: ['?', 8] });
    expect(neighbourPrompt('after:8')).toMatchObject({ answer: 9, shown: [8, '?'] });
    expect(neighbourPrompt('between:8')).toMatchObject({ answer: 8, shown: [7, '?', 9] });
    for (const key of farmOrder('neighbours', 100)) {
      const q = neighbourPrompt(key, lcg(5));
      expect(q.answer).toBeGreaterThanOrEqual(1);
      expect(q.answer).toBeLessThanOrEqual(20);
      expect(q.choices).toContain(q.answer);
      expect(distinct(q.choices)).toBe(true);
    }
  });

  it('same groups: exactly one of three groups has the number above, and it is never the only one with that count', () => {
    for (const n of farmOrder('same')) {
      const q = samePrompt(n, lcg(n));
      expect(q.counts).toHaveLength(3);
      expect(q.counts.filter((c) => c === n)).toHaveLength(1);
      expect(distinct(q.counts)).toBe(true);
    }
  });

  it('longer, shorter, taller and lower: the answer is the biggest or smallest, and every size differs by at least 0.2', () => {
    for (const kind of LENGTH_KINDS) for (let seed = 1; seed < 30; seed++) {
      const q = barPrompt(kind, lcg(seed));
      const lens = q.bars.map((b) => b.len).sort((a, b) => a - b);
      expect(lens[1] - lens[0]).toBeGreaterThanOrEqual(0.19);
      expect(lens[2] - lens[1]).toBeGreaterThanOrEqual(0.19);
      const answer = q.bars.find((b) => b.id === q.answer).len;
      expect(answer).toBe(kind === 'long' || kind === 'tall' ? lens[2] : lens[0]);
      expect(q.vertical).toBe(kind === 'tall' || kind === 'low');
    }
  });

  it('a shape in a picture: only the answer shows the shape, and no object is listed under two shapes', () => {
    const all = Object.values(SHAPE_OBJECTS).flat();
    expect(distinct(all)).toBe(true);
    for (const kind of SHAPE_KINDS) for (let seed = 1; seed < 20; seed++) {
      const q = picturePrompt(kind, lcg(seed));
      expect(q.choices.filter((c) => SHAPE_OBJECTS[kind].includes(c))).toEqual([q.answer]);
      expect(q.choices).toHaveLength(3);
    }
  });

  it('add and take away within 20 never go past 20 or below 0, and cross ten from a mix of 10 and a few more', () => {
    const keys = farmOrder('addten');
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) {
      const [a, b] = splitOp(key);
      if (key.includes('+')) {
        const q = addPrompt(key, lcg(1), 20);
        expect(q.answer).toBeGreaterThanOrEqual(10);
        expect(q.answer).toBeLessThanOrEqual(20);
        expect(Math.max(...q.choices)).toBeLessThanOrEqual(20);
        expect(q.choices).toContain(q.answer);
        expect(a).toBeLessThanOrEqual(10);
        expect(b).toBeLessThanOrEqual(10);
      } else {
        const q = takePrompt(key, lcg(1), 20);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(a).toBeGreaterThanOrEqual(10);
        expect(a).toBeLessThanOrEqual(20);
        expect(q.choices).toContain(q.answer);
      }
    }
    expect(takePrompt('13-5', lcg(1), 20).answer).toBe(8);
    expect(addPrompt('8+5', lcg(1), 20).answer).toBe(13);
  });

  it('tens and ones: 34 is three bundles of ten and four ones, and the digits swapped (43) are offered', () => {
    expect(tensPrompt(34, lcg(2))).toMatchObject({ tens: 3, ones: 4, answer: 34 });
    expect(tensPrompt(34, lcg(2)).choices).toContain(43);
    for (const n of farmOrder('tens', 100)) {
      const q = tensPrompt(n, lcg(n));
      expect(q.tens * 10 + q.ones).toBe(n);
      expect(q.choices).toContain(n);
      expect(distinct(q.choices)).toBe(true);
      expect(Math.min(...q.choices)).toBeGreaterThanOrEqual(10);
      expect(Math.max(...q.choices)).toBeLessThanOrEqual(99);
    }
  });

  it('counting in 2s, 5s and 10s: the next number is the last shown plus the jump, and counting on by one is offered', () => {
    expect(skipPrompt('5:4')).toMatchObject({ answer: 20, shown: [5, 10, 15] });
    expect(skipPrompt('2:3', lcg(1))).toMatchObject({ answer: 6, shown: [2, 4] });
    expect(skipPrompt('10:10', lcg(1))).toMatchObject({ answer: 100, shown: [70, 80, 90] });
    for (const key of farmOrder('skip')) {
      const q = skipPrompt(key, lcg(4));
      expect(q.answer).toBe(q.shown.at(-1) + q.step);
      expect(q.choices).toContain(q.answer);
      expect(distinct(q.choices)).toBe(true);
    }
    expect(skipPrompt('5:4', lcg(1)).choices).toContain(16);
  });

  it.each(['en', 'hi'])('every farm rung builds a playable prompt in %s: distinct cards, one right answer, every tappable card is an option', (lang) => {
    const env = (cap) => ({ lang, T: STRINGS[lang], cap, rng: lcg(2), vrng: lcg(9), w: 1180, h: 820 });
    for (const kind of LADDER_FARM_KINDS) for (const cap of [10, 20, 100]) {
      const sub = createSubject(farmOrder(kind, cap));
      for (let i = 0; i < 30; i++) {
        const spec = buildFarmPrompt(kind, sub, env(cap));
        expect(distinct(spec.cards.map((c) => c.id)), kind).toBe(true);
        expect(spec.parts.length, kind).toBeGreaterThan(0);
        expect(spec.round.optionIds, kind).toContain(spec.round.targetId);
        expect(spec.cards.filter((c) => !c.still).map((c) => c.id).sort(), kind).toEqual([...spec.round.optionIds].sort());
        for (const p of spec.parts) expect(p.text, `${kind} ${lang}`).not.toMatch(/\{x\}|undefined/);
      }
    }
  });

  it('Before and after says the numbers aloud: the question leads in English and follows the numbers in Hindi', () => {
    const sub = createSubject(['between:8']);
    sub.introduced = ['between:8'];
    sub.items['between:8'] = createSubject(['between:8']).items['between:8'] ?? sub.items['between:8'];
    const en = buildFarmPrompt('neighbours', sub, { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(1), vrng: lcg(1) });
    expect(en.parts.map((p) => p.text).slice(1)).toEqual(['seven', 'and', 'nine']);
    expect(en.wordBar).toBe('7   ?   9');
    const hi = buildFarmPrompt('neighbours', sub, { lang: 'hi', T: STRINGS.hi, cap: 20, rng: lcg(1), vrng: lcg(1) });
    expect(hi.parts.map((p) => p.text).slice(0, 3)).toEqual(['सात', 'और', 'नौ']);
  });
});

describe('Sound Garden rungs', () => {
  it('each rung asks about a word or sound it lists, and the answer card is the one for the target', () => {
    for (const kind of GARDEN_RUNG_KINDS) {
      const progress = freshProgress();
      const order = kind === 'read' ? BLEND_WORDS.map((w) => w.word) : rungOrder(rungByKind(kind), ctx(progress));
      const sub = createSubject(order);
      for (let i = 0; i < 60; i++) {
        const p = gardenRungPrompt(kind, { sub, rng: lcg(i + 1), vrng: lcg(i + 7) });
        expect(order, kind).toContain(p.target);
        expect(distinct(p.cards.map((c) => c.id)), kind).toBe(true);
        expect(p.cards.map((c) => c.id), kind).toContain(p.target);
        expect(p.cards).toHaveLength(3);
        if (['read', 'dwords', 'gphrase'].includes(kind)) { expect(p.wordBar).toBe(p.target); expect(p.afterWord.text).toBe(p.target); }
        else expect(p.wordBar).toBeUndefined();
        expect(p.subjectName).toBe(`rung:${kind}`);
        recordPrompt(sub, p.target, 0, order);
      }
    }
  });

  it('the word is shown, not spoken, in the question: Mithu names it only after the right tap', () => {
    for (const [kind, order] of [['read', BLEND_WORDS.map((w) => w.word)], ['dwords', DIGRAPH_WORDS.map((w) => w.word)], ['gphrase', ENGLISH_PHRASES.map((p) => p.phrase)]]) {
      const sub = createSubject(order);
      for (let i = 0; i < 20; i++) {
        const p = gardenRungPrompt(kind, { sub, rng: lcg(i + 3) });
        for (const part of p.parts) expect(part.text, kind).not.toContain(p.target);
      }
    }
  });

  it('the sound rung says "sh, as in ship" with the sound and word in English, and the joining word in Hindi', () => {
    const sub = createSubject(DIGRAPHS.map((d) => d.sound));
    const target = 'sh';
    const en = gardenRungPrompt('digraph', { sub: { ...sub, introduced: [target, 'ch', 'th'] }, rng: () => 0 });
    expect(en.parts.at(-1).text).toBe(`${en.target}, as in ${DIGRAPHS.find((d) => d.sound === en.target).word}`);
    const hi = gardenRungPrompt('digraph', { sub, lang: 'hi', rng: () => 0 });
    expect(hi.parts.slice(-3).map((p) => p.lang)).toEqual(['en', 'hi', 'en']);
  });

  it('the word lists follow the Class 1 content: 10 sounds, tricky words I the he she we me be was to do go no', () => {
    expect(DIGRAPHS.map((d) => d.sound)).toEqual(['sh', 'ch', 'th', 'ng', 'ck', 'qu', 'ee', 'oo', 'ai', 'oa']);
    expect(TRICKY_WORDS).toEqual(['I', 'the', 'he', 'she', 'we', 'me', 'be', 'was', 'to', 'do', 'go', 'no']);
    for (const d of DIGRAPHS) expect(d.word, d.sound).toContain(d.sound);
    for (const { word } of DIGRAPH_WORDS) expect(DIGRAPHS.some((d) => word.includes(d.sound)), word).toBe(true);
    for (const list of [BLEND_WORDS, DIGRAPH_WORDS]) { expect(distinct(list.map((w) => w.word))).toBe(true); expect(distinct(list.map((w) => w.icon)), 'pictures differ').toBe(true); }
    expect(distinct(ENGLISH_PHRASES.map((p) => p.icon))).toBe(true);
    for (const { phrase, icon } of ENGLISH_PHRASES) { expect(phrase).toMatch(/^[a-z ]+$/); expect(icon.match(/\p{Extended_Pictographic}/gu)).toHaveLength(2); }
  });

  it('read a word offers only blend words whose letters she has met', () => {
    const progress = freshProgress();
    const phon = subjectOf(progress, 'phonics', JOLLY_ORDER);
    expect(phon.introduced).toEqual(['s', 'a', 't']);
    expect(rungOrder(rungByKind('read'), ctx(progress))).toEqual([]);
    phon.introduced.push('u', 'n');
    expect(rungOrder(rungByKind('read'), ctx(progress))).toEqual(['sun', 'ant', 'nut']);
  });
});

describe('Akshar Pond rungs', () => {
  const lists = { words2: WORDS2, words3: WORDS3, matrashort: MATRA_SHORT_WORDS, matralong: MATRA_LONG_WORDS, hphrase: HINDI_PHRASES };

  it('every new word is made of aksharas that exist, its syllables join back to the word, and its pictures differ', () => {
    const everything = [...JOIN_WORDS, ...MATRA_WORDS, ...Object.values(lists).flat()];
    expect(distinct(everything.map((w) => w.word))).toBe(true);
    for (const [kind, list] of Object.entries(lists)) {
      expect(distinct(list.map((w) => w.icon)), kind).toBe(true);
      for (const w of list) {
        for (const l of w.letters) expect(AKSHAR_ORDER, w.word).toContain(l);
        expect(syllables(w.word).join(''), w.word).toBe(w.word.replace(/ /g, ''));
        expect(w.wr, w.word).toMatch(/^[a-z ]+$/);
      }
    }
    for (const w of WORDS2) expect([...w.word], w.word).toHaveLength(2);
    for (const w of WORDS3) expect([...w.word], w.word).toHaveLength(3);
    for (const w of MATRA_SHORT_WORDS) expect(w.word, w.word).toMatch(/[िीुू]/);
    for (const w of MATRA_LONG_WORDS) expect(w.word, w.word).toMatch(/[ेैोौं]/);
    for (const w of HINDI_PHRASES) expect(w.word.split(' ')).toHaveLength(2);
  });

  it('the UKG list holds the words the plan names', () => {
    expect(WORDS3.map((w) => w.word)).toEqual(['कमल', 'नमक', 'बतख', 'मटर', 'कलम', 'शहर']);
  });

  it('English fallback spells matra sounds: कि is ki, की is kee, तं is tan, जा is jaa', () => {
    expect(['कि', 'की', 'तं', 'जा', 'के', 'कै', 'को', 'कौ', 'कु', 'कू'].map(romanSyllable)).toEqual(['ki', 'kee', 'tan', 'jaa', 'ke', 'kai', 'ko', 'kau', 'ku', 'koo']);
  });

  it.each([true, false])('each pond rung builds a playable prompt (Hindi voice: %s) that names the picture after the right tap once the word is steady', (hi) => {
    for (const kind of POND_RUNG_KINDS) {
      const order = lists[kind].map((w) => w.word);
      const sub = createSubject(order);
      for (let i = 0; i < 40; i++) {
        const p = pondPrompt(kind, { akshar: null, rung: sub, hi, rng: lcg(i + 1), vrng: lcg(i + 5) });
        expect(order, kind).toContain(p.target);
        expect(p.cards.map((c) => c.id), kind).toContain(p.target);
        expect(distinct(p.cards.map((c) => c.id))).toBe(true);
        expect(p.wordBar).toBe(p.target);
        expect(p.subjectName).toBe(`rung:${kind}`);
        recordPrompt(sub, p.target, 0, order);
        recordPrompt(sub, p.target, 0, order);
      }
      const steady = Object.values(sub.items).filter((it) => it.step === 2).length;
      expect(steady, kind).toBeGreaterThan(0);
    }
  });

  it('a phrase is said whole, never spelled out syllable by syllable', () => {
    const order = HINDI_PHRASES.map((w) => w.word);
    const sub = createSubject(order);
    for (const id of order) { sub.introduced.includes(id) || sub.introduced.push(id); sub.items[id] ??= { ...sub.items[order[0]], step: 2 }; sub.items[id].step = 2; }
    const p = pondPrompt('hphrase', { akshar: null, rung: sub, hi: true, rng: lcg(3) });
    expect(p.parts.some((x) => x.text === p.target)).toBe(true);
    expect(p.parts.some((x) => syllables(p.target).length > 1 && x.text === syllables(p.target)[0])).toBe(false);
  });

  it('Class 1 aksharas of a word rung wait for the aksharas to be met', () => {
    const progress = freshProgress();
    subjectOf(progress, 'akshar', AKSHAR_ORDER).introduced.push(...['क', 'म', 'ल', 'न', 'ब', 'त', 'ख']);
    expect(rungOrder(rungByKind('words3'), ctx(progress))).toEqual(['कमल', 'नमक', 'बतख', 'कलम']);
  });
});

describe('the lines the rungs say', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/voice/manifest.json', import.meta.url), 'utf8'));
  const has = (key) => key in manifest.clips;
  const sayable = (text, lang) => resolveClips(text, lang, has) !== null || rungLines()[lang].has(text);

  it('everything a rung prompt says is a clip already, or is listed for the clip maker, so no line is lost', () => {
    const lost = new Set();
    const note = (kind, parts) => parts.filter((p) => p.text).forEach((p) => sayable(p.text, p.lang) || lost.add(`${kind}: ${p.lang} ${p.text}`));
    for (const lang of ['en', 'hi']) {
      for (const kind of GARDEN_RUNG_KINDS) {
        const order = rungOrder(rungByKind(kind), { progress: { subjects: { phonics: { introduced: JOLLY_ORDER } } }, cap: 100 });
        const sub = createSubject(order);
        for (let i = 0; i < 80; i++) { const p = gardenRungPrompt(kind, { sub, lang, rng: lcg(i + 1), vrng: lcg(i + 2) }); note(kind, [...p.parts, ...(p.afterWord ? [p.afterWord] : [])]); }
      }
      for (const kind of LADDER_FARM_KINDS) {
        const sub = createSubject(farmOrder(kind, 100));
        for (let i = 0; i < 120; i++) { const spec = buildFarmPrompt(kind, sub, { lang, T: STRINGS[lang], cap: 100, rng: lcg(i + 1), vrng: lcg(i + 3), w: 1180, h: 820 }); note(kind, spec.parts); }
      }
    }
    for (const kind of POND_RUNG_KINDS) {
      const order = lists2[kind].map((w) => w.word);
      const sub = createSubject(order);
      for (const steady of [0, 2]) {
        sub.introduced.forEach((id) => { sub.items[id].step = steady; });
        for (let i = 0; i < 60; i++) { const p = pondPrompt(kind, { akshar: null, rung: sub, hi: true, rng: lcg(i + 1), vrng: lcg(i + 4) }); note(kind, [...p.parts, ...(p.afterWord ? [p.afterWord] : [])]); }
      }
    }
    expect([...lost]).toEqual([]);
  });

  it('the clip maker lists every rung line once, flagged, and none of them is a line children already hear', () => {
    const lines = fixedLines();
    const flagged = lines.filter((l) => l.rung);
    expect(flagged.length).toBeGreaterThan(150);
    expect(new Set(flagged.map((l) => clipKey(l.lang, l.text))).size).toBe(flagged.length);
    for (const l of flagged) expect(rungLines()[l.lang].has(l.text)).toBe(true);
  });
});
const lists2 = { words2: WORDS2, words3: WORDS3, matrashort: MATRA_SHORT_WORDS, matralong: MATRA_LONG_WORDS, hphrase: HINDI_PHRASES };
