// Every fixed line Mithu says, listed from the game's own strings and data so the clip maker and the
// tests cannot drift from what the game says. A line is a clip or, past twenty, a clip around a number.
import { STRINGS } from '../data/strings.js';
import { EN_WORDS, HI_WORDS, WHOLE_SENTENCE_MAX } from '../data/numbers.js';
import { FIRST_SOUND_WORDS, BLEND_WORDS, ABC_ORDER } from '../data/phonics.js';
import { AKSHAR, JOIN_WORDS, MATRA_WORDS, syllables } from '../data/akshar.js';

// The longest a shipped clip may run: the game stops waiting for one after this, and the maker rejects longer ones.
export const MAX_CLIP_SECONDS = 20;
export const clipKey = (lang, text) => `${lang}|${text}`;

const WORDS = { en: EN_WORDS, hi: HI_WORDS };
const PUNCT = '[\\s.?!।,]';
const bigNumberPattern = (lang) => {
  const words = WORDS[lang].slice(WHOLE_SENTENCE_MAX + 1).sort((a, b) => b.length - a.length);
  return new RegExp(`(^|\\s)(${words.join('|')})(?=${PUNCT}|$)`);
};
const PATTERNS = { en: bigNumberPattern('en'), hi: bigNumberPattern('hi') };

// "Can you find the number forty-five?" -> ["Can you find the number", "forty-five"]: the number word is its
// own clip and the sentence around it another. Null when the line holds no number past twenty.
export function splitAtNumber(text, lang) {
  const m = PATTERNS[lang]?.exec(text);
  if (!m) return null;
  const start = m.index + m[1].length;
  const end = start + m[2].length;
  const before = text.slice(0, start).trim();
  const after = text.slice(end).replace(new RegExp(`^${PUNCT}+`), '').trim();
  return [before, m[2], after].filter(Boolean);
}

// The clip keys that say `text`, or null when any piece has no clip (the device voice then speaks it).
export function resolveClips(text, lang, has) {
  const whole = clipKey(lang, text);
  if (has(whole)) return [whole];
  const pieces = splitAtNumber(text, lang);
  if (!pieces) return null;
  const keys = pieces.map((p) => clipKey(lang, p));
  return keys.every(has) ? keys : null;
}

// The garden's "s, as in sun" line; the picture word falls back to box where a letter has none (x).
export const exampleWord = (letter) => FIRST_SOUND_WORDS[letter]?.word ?? 'box';
export const soundLine = (letter) => `${letter}, ${STRINGS.en.soundJoin} ${exampleWord(letter)}`;

const SINGLE = ['gardenWelcome', 'popAsk', 'ispyAsk', 'blendTail', 'traceAsk', 'tryAgain', 'glow', 'stickerAsk', 'stickerPlaced',
  'friendSleeping', 'soundJoin', 'pondWelcome', 'catchAsk', 'firstAsk', 'joinAsk', 'joinLetters', 'joinTail', 'matraAsk',
  'pondTraceAsk', 'fromWord', 'helloLead', 'helloTail', 'sunsetLead', 'sunsetTail'];
const FARM_SINGLE = ['welcome', 'howMany', 'more', 'fewer', 'ducksNow', 'birdsLeft', 'pattern'];

export function fixedLines() {
  const out = { en: new Set(), hi: new Set() };
  const add = (lang, text) => { if (text) out[lang].add(text); };
  for (const lang of ['en', 'hi']) {
    const T = STRINGS[lang];
    const F = T.farm;
    const W = (n) => WORDS[lang][n];
    SINGLE.forEach((k) => add(lang, T[k]));
    T.cheer.forEach((c) => add(lang, c));
    add(lang, T.hello('')); add(lang, T.sunset(''));
    FARM_SINGLE.forEach((k) => add(lang, F[k]));
    for (let n = 1; n <= 20; n++) {
      add(lang, F.feed(W(n), n)); add(lang, F.feedThanks(W(n), n)); add(lang, W(n));
    }
    for (let n = 1; n <= 9; n++) {
      add(lang, F.ducksHere(W(n), n)); add(lang, F.ducksJoin(W(n), n)); add(lang, F.birdsHere(W(n), n)); add(lang, F.birdsGo(W(n), n));
    }
    for (let n = 1; n <= 100; n++) {
      const line = F.findNumber(W(n));
      const pieces = splitAtNumber(line, lang);
      (pieces ?? [line]).forEach((p) => add(lang, p));
      add(lang, W(n));
    }
    Object.values(F.shapeNames).forEach((s) => add(lang, F.shape(s)));
  }
  // The garden's letters and picture words, spoken by the English voice, in both framings.
  for (const l of ABC_ORDER) {
    add('en', l); add('en', soundLine(l)); add('en', exampleWord(l));
  }
  BLEND_WORDS.forEach((b) => add('en', b.word));
  // Akshar Pond is always Hindi.
  for (const [a, row] of Object.entries(AKSHAR)) {
    add('hi', a);
    if (row.first) { add('hi', `${a} ${STRINGS.hi.fromWord} ${row.word}`); add('hi', `${STRINGS.hi.fromWord} ${row.word}`); }
  }
  for (const w of [...JOIN_WORDS, ...MATRA_WORDS]) {
    add('hi', w.word);
    syllables(w.word).forEach((s) => add('hi', s));
  }
  return [...out.en].map((text) => ({ lang: 'en', text })).concat([...out.hi].map((text) => ({ lang: 'hi', text })));
}
