// Sound Garden rungs after the first games: reading words, the Class 1 sounds, tricky words and phrases.
// Each builder returns plain data (cards, what Mithu says) so a prompt can be checked without a browser.
import { DIGRAPHS, DIGRAPH_WORDS, TRICKY_WORDS, ENGLISH_PHRASES, BLEND_WORDS } from '../data/phonics.js';
import { t } from '../data/strings.js';
import { phrase } from '../data/variety.js';
import { pickNext, choicesFor } from '../engine/adaptive.js';

export const GARDEN_RUNG_KINDS = ['read', 'digraph', 'dwords', 'tricky', 'gphrase'];
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const cardsOf = (ids, build) => ids.map((id, i) => ({ id, petal: PETALS[i % PETALS.length], ...build(id) }));

// "sh, as in ship": the sound and the word go to the English voice, the joining word to the Hindi one.
export function soundSay(sound, word, lang) {
  return lang === 'hi'
    ? [{ text: sound, lang: 'en' }, { text: t('hi').soundJoin, lang: 'hi' }, { text: word, lang: 'en' }]
    : [{ text: `${sound}, ${t('en').soundJoin} ${word}`, lang: 'en' }];
}

const byWord = (list, key) => Object.fromEntries(list.map((x) => [x[key], x]));
const DIGRAPH_OF = byWord(DIGRAPHS, 'sound');
const DWORD_OF = byWord(DIGRAPH_WORDS, 'word');
const BLEND_OF = byWord(BLEND_WORDS, 'word');
const PHRASE_OF = byWord(ENGLISH_PHRASES, 'phrase');

// One prompt of a garden rung. `sub` is the rung's progress subject, `lang` the language of the question.
// The word or phrase is shown, never spoken first; the right tap names it (afterWord), so she does the reading.
export function gardenRungPrompt(kind, { sub, lang = 'en', rng = Math.random, vrng = Math.random }) {
  const target = pickNext(sub, rng).id;
  const ids = choicesFor(sub, target, 3, rng);
  const base = { kind, target, subjectName: `rung:${kind}` };
  if (kind === 'read') {
    return { ...base, wordBar: target, afterWord: { text: target, lang: 'en' },
      cards: cardsOf(ids, (w) => ({ icon: BLEND_OF[w].icon })), parts: [{ text: phrase(lang, 'readAsk', vrng), lang }] };
  }
  if (kind === 'dwords') {
    return { ...base, wordBar: target, afterWord: { text: target, lang: 'en' },
      cards: cardsOf(ids, (w) => ({ icon: DWORD_OF[w].icon })), parts: [{ text: phrase(lang, 'readAsk', vrng), lang }] };
  }
  if (kind === 'digraph') {
    return { ...base, cards: cardsOf(ids, (s) => ({ text: s })),
      parts: [{ text: phrase(lang, 'popAsk', vrng), lang }, ...soundSay(target, DIGRAPH_OF[target].word, lang)] };
  }
  if (kind === 'tricky') {
    return { ...base, cards: cardsOf(ids, (w) => ({ text: w })), parts: [{ text: phrase(lang, 'wordAsk', vrng), lang }, { text: target, lang: 'en' }] };
  }
  if (kind === 'gphrase') {
    return { ...base, wordBar: target, afterWord: { text: target, lang: 'en' },
      cards: cardsOf(ids, (p) => ({ icon: PHRASE_OF[p].icon })), parts: [{ text: phrase(lang, 'readAsk', vrng), lang }] };
  }
  throw new Error(`unknown garden rung ${kind}`);
}
