import { AKSHAR, AKSHAR_WORDS, JOIN_WORDS, MATRA_WORDS, eligibleWords, soundsAlike, syllables } from '../data/akshar.js';
import { t } from '../data/strings.js';
import { phrase } from '../data/variety.js';
import { rotator } from '../engine/rotate.js';
import { pickNext, choicesFor, daysRightCount, stepOf, STEADY } from '../engine/adaptive.js';
import { POND_WORD_LISTS } from '../engine/ladder.js';
import { DEVANAGARI } from '../world/textures.js';

export const POND_KINDS = ['catch', 'first', 'join', 'matra', 'htrace'];
// The rungs that open after the first games; they are word games, so each has a word list in the ladder.
export const POND_RUNG_KINDS = ['words2', 'words3', 'matrashort', 'matralong', 'hphrase'];
export const JOIN_UNLOCK_STEADY = 12; // aksharas right on two days before words, as the blend train waits for 12 sounds
export const MATRA_UNLOCK_STEADY = 4; // two-letter words right on two days before the आ words
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const MIN_WORDS = 3;

// An item counts toward a gate once it has been right on two different days, not after two lucky taps.
const steadyOf = (sub) => (sub ? daysRightCount(sub, 2) : 0);

// Roman sound of one syllable for the English fallback: ज -> ja, रा -> raa, कि -> ki, तं -> tan.
const MATRA_ROMAN = { 'ा': ['a', false], 'ि': ['i', true], 'ी': ['ee', true], 'ु': ['u', true], 'ू': ['oo', true], 'े': ['e', true], 'ै': ['ai', true], 'ो': ['o', true], 'ौ': ['au', true], 'ं': ['n', false] };
export function romanSyllable(syl) {
  const base = AKSHAR[syl[0]].r;
  const m = MATRA_ROMAN[syl[1]];
  if (!m) return base;
  const [sound, replacesA] = m;
  return (replacesA && base.endsWith('a') ? base.slice(0, -1) : base) + sound;
}
export { syllables };

export const aksharMet = (progress) => new Set(progress.subjects.akshar?.introduced ?? []);
export const joinWords = (progress) => eligibleWords(JOIN_WORDS, aksharMet(progress));
export const matraWords = (progress) => eligibleWords(MATRA_WORDS, aksharMet(progress));

// Which pond activities are awake: words wait for 12 aksharas right on two days and 3 makeable words,
// आ words wait for 4 two-letter words right on two days.
export function pondOpen(progress) {
  const join = steadyOf(progress.subjects.akshar) >= JOIN_UNLOCK_STEADY && joinWords(progress).length >= MIN_WORDS;
  const matra = join && steadyOf(progress.subjects.join) >= MATRA_UNLOCK_STEADY && matraWords(progress).length >= MIN_WORDS;
  return { join, matra };
}

const cardOf = (items, build) => items.map((x, i) => ({ ...build(x), petal: PETALS[i % PETALS.length] }));

// One prompt of a pond activity. `subjects` are { akshar, join, matra } progress subjects, `hi`
// says Mithu can speak Hindi (a device voice, or the clips the game ships). Returns the target, the cards and what Mithu says.
export function pondPrompt(kind, { akshar, join, matra, rung = null, hi, clips = null, rng = Math.random, vrng = Math.random }) {
  const lang = hi ? 'hi' : 'en';
  const tx = t(lang);
  if (kind in POND_WORD_LISTS) {
    const sub = kind === 'join' ? join : kind === 'matra' ? matra : rung;
    const words = POND_WORD_LISTS[kind];
    const spell = kind !== 'hphrase'; // a phrase is said whole; spelling out every syllable of two words is too long
    const byWord = Object.fromEntries(words.map((w) => [w.word, w]));
    const target = pickNext(sub, rng).id;
    const ids = choicesFor(sub, target, 3, rng);
    const w = byWord[target];
    const ask = phrase(lang, kind === 'join' ? 'joinAsk' : 'matraAsk', vrng);
    const tail = phrase(lang, 'joinTail', vrng);
    // Until the word is steady the question names the word (with a Hindi voice, after its letters);
    // once steady only the letters are said, and the word is named after the right tap (afterWord),
    // so the child does the joining. A single akshar plays the grown-up's recording when there is one.
    const known = spell && stepOf(sub, target) === STEADY;
    const letter = (syl) => {
      const text = hi ? syl : romanSyllable(syl);
      return syl.length === 1 && clips?.has(syl) ? { clip: syl, fallback: text, fallbackLang: lang } : { text, lang };
    };
    const letters = spell ? syllables(target).map(letter) : [];
    const parts = known
      ? [{ text: hi ? ask : phrase(lang, 'joinLetters', vrng), lang }, ...letters, { text: tail, lang }]
      : hi
        ? [{ text: ask, lang }, ...letters, { text: target, lang }, { text: tail, lang }]
        : [{ text: `${ask} ${w.wr}?`, lang }];
    const afterWord = known ? { text: hi ? target : w.wr, lang } : null;
    return { kind, subjectName: kind === 'join' || kind === 'matra' ? kind : `rung:${kind}`, target, cards: cardOf(ids, (id) => ({ id, icon: byWord[id].icon })), parts, wordBar: target, afterWord };
  }
  const target = pickNext(akshar, rng).id;
  const row = AKSHAR[target];
  // The picture word changes from one prompt of a letter to the next.
  const wordOf = (l) => rotator.pick(`akshar-word:${l}`, AKSHAR_WORDS[l], vrng);
  const targetWord = row.first ? wordOf(target) : null;
  // A recorded clip of the akshar replaces the device voice; the voice is the fallback.
  const said = (withWord) => {
    const en = { text: withWord && row.first ? `${row.r}, ${t('en').fromWord} ${targetWord.wr}` : row.r, lang: 'en' };
    const hiText = withWord && row.first ? `${target} ${tx.fromWord} ${targetWord.word}` : target;
    const voice = hi ? { text: hiText, lang } : en;
    if (!clips?.has(target)) return [voice];
    const clip = { clip: target, fallback: hi ? target : row.r, fallbackLang: lang };
    return withWord && row.first ? [clip, hi ? { text: `${tx.fromWord} ${targetWord.word}`, lang } : { text: `${t('en').fromWord} ${targetWord.wr}`, lang }] : [clip];
  };
  // distractors never sound like the target, or a tap that is right by ear would count as a miss
  const apart = (l) => !soundsAlike(l, target, hi);
  const pickCards = (allowed) => {
    const strict = choicesFor(akshar, target, 3, rng, (l) => allowed(l) && apart(l));
    return strict.length === 3 ? strict : choicesFor(akshar, target, 3, rng, allowed);
  };
  if (kind === 'first' && row.first) {
    const ids = pickCards((l) => AKSHAR[l].first);
    return {
      kind, subjectName: 'akshar', target,
      cards: cardOf(ids, (id) => ({ id, icon: id === target ? targetWord.icon : wordOf(id).icon })),
      parts: [{ text: phrase(lang, 'firstAsk', vrng), lang }, ...said(false)],
    };
  }
  if (kind === 'htrace') {
    return { kind, subjectName: 'akshar', target, cards: [], parts: [{ text: phrase(lang, 'pondTraceAsk', vrng), lang }, ...said(true)] };
  }
  // catch the letter; also the stand-in when the target has no first-sound picture
  const ids = pickCards(() => true);
  return {
    kind: 'catch', subjectName: 'akshar', target,
    cards: cardOf(ids, (id) => ({ id, text: id, font: DEVANAGARI })),
    parts: [{ text: phrase(lang, 'catchAsk', vrng), lang }, ...said(true)],
  };
}
