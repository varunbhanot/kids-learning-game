import { AKSHAR, JOIN_WORDS, MATRA_WORDS, eligibleWords } from '../data/akshar.js';
import { t } from '../data/strings.js';
import { pickNext, choicesFor, steadyCount } from '../engine/adaptive.js';
import { DEVANAGARI } from '../world/textures.js';

export const POND_KINDS = ['catch', 'first', 'join', 'matra', 'htrace'];
export const JOIN_UNLOCK_STEADY = 12; // steady aksharas before words, as the blend train waits for 12 sounds
export const MATRA_UNLOCK_STEADY = 4; // steady two-letter words before the आ words
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const MIN_WORDS = 3;

const steadyOf = (sub) => (sub ? steadyCount(sub) : 0);

// Syllables of a word made of consonants with an optional आ matra: जल -> ज, ल; राजा -> रा, जा.
export const syllables = (word) => word.match(/[क-ह]ा?/g) ?? [];

export const aksharMet = (progress) => new Set(progress.subjects.akshar?.introduced ?? []);
export const joinWords = (progress) => eligibleWords(JOIN_WORDS, aksharMet(progress));
export const matraWords = (progress) => eligibleWords(MATRA_WORDS, aksharMet(progress));

// Which pond activities are awake: words wait for 12 steady aksharas and 3 makeable words,
// आ words wait for 4 steady two-letter words.
export function pondOpen(progress) {
  const join = steadyOf(progress.subjects.akshar) >= JOIN_UNLOCK_STEADY && joinWords(progress).length >= MIN_WORDS;
  const matra = join && steadyOf(progress.subjects.join) >= MATRA_UNLOCK_STEADY && matraWords(progress).length >= MIN_WORDS;
  return { join, matra };
}

const cardOf = (items, build) => items.map((x, i) => ({ ...build(x), petal: PETALS[i % PETALS.length] }));

// One prompt of a pond activity. `subjects` are { akshar, join, matra } progress subjects, `hi`
// says an on-device Hindi voice exists. Returns the target, the cards and what Mithu says.
export function pondPrompt(kind, { akshar, join, matra, hi, rng = Math.random }) {
  const lang = hi ? 'hi' : 'en';
  const tx = t(lang);
  if (kind === 'join' || kind === 'matra') {
    const sub = kind === 'join' ? join : matra;
    const words = kind === 'join' ? JOIN_WORDS : MATRA_WORDS;
    const byWord = Object.fromEntries(words.map((w) => [w.word, w]));
    const target = pickNext(sub, rng).id;
    const ids = choicesFor(sub, target, 3, rng);
    const w = byWord[target];
    const ask = kind === 'join' ? tx.joinAsk : tx.matraAsk;
    // Hindi: the aksharas, then the word they make. English fallback names the word in roman.
    const parts = hi
      ? [{ text: ask, lang }, ...syllables(target).map((text) => ({ text, lang })), { text: target, lang }, { text: tx.joinTail, lang }]
      : [{ text: `${ask} ${w.wr}?`, lang }];
    return { kind, subjectName: kind, target, cards: cardOf(ids, (id) => ({ id, icon: byWord[id].icon })), parts, wordBar: target };
  }
  const target = pickNext(akshar, rng).id;
  const row = AKSHAR[target];
  const say = (text, roman) => (hi ? { text, lang } : { text: roman, lang });
  if (kind === 'first' && row.first) {
    const ids = choicesFor(akshar, target, 3, rng, (l) => AKSHAR[l].first);
    return {
      kind, subjectName: 'akshar', target,
      cards: cardOf(ids, (id) => ({ id, icon: AKSHAR[id].icon })),
      parts: [{ text: tx.firstAsk, lang }, say(target, row.r)],
    };
  }
  if (kind === 'htrace') {
    return { kind, subjectName: 'akshar', target, cards: [], parts: [{ text: tx.pondTraceAsk, lang }, say(`${target} ${tx.fromWord} ${row.word}`, `${row.r}, ${t('en').fromWord} ${row.wr}`)] };
  }
  // catch the letter; also the stand-in when the target has no first-sound picture
  const ids = choicesFor(akshar, target, 3, rng);
  return {
    kind: 'catch', subjectName: 'akshar', target,
    cards: cardOf(ids, (id) => ({ id, text: id, font: DEVANAGARI })),
    parts: [{ text: tx.catchAsk, lang }, say(`${target} ${tx.fromWord} ${row.word}`, `${row.r}, ${t('en').fromWord} ${row.wr}`)],
  };
}
