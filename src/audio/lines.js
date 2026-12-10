// Every fixed line Mithu says, listed from the game's own strings and data so the clip maker and the
// tests cannot drift from what the game says. A line is a clip or, past twenty, a clip around a number.
import { STRINGS } from '../data/strings.js';
import { EN_WORDS, HI_WORDS, WHOLE_SENTENCE_MAX } from '../data/numbers.js';
import { PICTURE_WORDS, FIRST_SOUND_WORDS, BLEND_WORDS, ABC_ORDER, DIGRAPHS, DIGRAPH_WORDS, TRICKY_WORDS, ENGLISH_PHRASES } from '../data/phonics.js';
import { AKSHAR, AKSHAR_WORDS, JOIN_WORDS, MATRA_WORDS, WORDS2, WORDS3, MATRA_SHORT_WORDS, MATRA_LONG_WORDS, HINDI_PHRASES, syllables } from '../data/akshar.js';
import { PHRASES, GAPPED, SHAPE_GAPPED, LADDER_PHRASE_KEYS, feedFrames, sceneLine } from '../data/variety.js';
import { STICKER_SETS } from '../data/stickers.js';
import { MISSIONS, MISSION_LEAD } from '../data/home.js';
import { WOODS_KINDS } from '../data/woods.js';
import { COLOURS, POSITION_THINGS, POSITIONS, POSITION_HOLDERS, positionClause } from '../data/rainbow.js';
import { FEED_SCENES, ADD_SCENES, TAKE_SCENES, TAKERS } from '../data/scenes.js';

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
export const soundLine = (letter, word = exampleWord(letter)) => `${letter}, ${STRINGS.en.soundJoin} ${word}`;

const SINGLE = ['gardenWelcome', 'stickerAsk', 'stickerPlaced', 'friendSleeping', 'soundJoin', 'pondWelcome', 'fromWord',
  'helloLead', 'helloTail', 'sunsetLead', 'sunsetTail'];
const FARM_SINGLE = ['welcome'];

// Lines of the skill ladder's rungs (read a word, sh ch th, before and after, and the rest). They are listed with `rung: true` so the clip maker voices them and the
// tests can tell them from the lines every child hears at once.
export function rungLines() {
  const out = { en: new Set(), hi: new Set() };
  const add = (lang, text) => { if (text) out[lang].add(text); };
  for (const lang of ['en', 'hi']) {
    const T = STRINGS[lang];
    add(lang, T.and);
    // Rainbow Hill: its welcome, the ten colour words and every sentence that says where a thing is.
    add(lang, T.rainbow.welcome);
    COLOURS.forEach((c) => add(lang, c[lang]));
    for (const t of POSITION_THINGS) for (const rel of POSITIONS) for (const h of POSITION_HOLDERS[rel]) add(lang, positionClause(lang, t.id, rel, h));
    Object.values(T.woke).forEach((x) => add(lang, x));
    for (const key of LADDER_PHRASE_KEYS) {
      for (const text of PHRASES[lang][key]) {
        if (SHAPE_GAPPED.has(key)) Object.values(T.farm.shapeNames).forEach((name) => add(lang, text.replace('{x}', name)));
        else add(lang, text);
      }
    }
  }
  DIGRAPHS.forEach(({ sound, word }) => { add('en', soundLine(sound, word)); add('en', sound); add('en', word); });
  DIGRAPH_WORDS.forEach(({ word }) => add('en', word));
  TRICKY_WORDS.forEach((word) => add('en', word));
  ENGLISH_PHRASES.forEach(({ phrase }) => add('en', phrase));
  for (const w of [...WORDS2, ...WORDS3, ...MATRA_SHORT_WORDS, ...MATRA_LONG_WORDS]) {
    add('hi', w.word);
    syllables(w.word).forEach((s) => add('hi', s));
  }
  HINDI_PHRASES.forEach((w) => add('hi', w.word));
  return out;
}

export function fixedLines() {
  const out = { en: new Set(), hi: new Set() };
  const add = (lang, text) => { if (text) out[lang].add(text); };
  for (const lang of ['en', 'hi']) {
    const T = STRINGS[lang];
    const F = T.farm;
    const W = (n) => WORDS[lang][n];
    SINGLE.forEach((k) => add(lang, T[k]));
    add(lang, T.hello('')); add(lang, T.sunset(''));
    FARM_SINGLE.forEach((k) => add(lang, F[k]));
    add(lang, T.woodsWelcome);
    // Wonder Woods: each question is one clip, a question for the whole kind or one for each item.
    for (const kind of Object.values(WOODS_KINDS)) (kind.type === 'class' ? [kind] : kind.items).forEach((x) => add(lang, x.ask[lang]));
    // Mithu's island suggestions and the goodnight missions are heard by every child, so each has a clip.
    Object.values(T.suggest).forEach((x) => add(lang, x));
    add(lang, MISSION_LEAD[lang]);
    MISSIONS.forEach((m) => add(lang, m[lang]));
    // Every phrasing of every question, try-again, glow and cheer; a {x} gap is a number or a shape name.
    for (const [key, list] of Object.entries(PHRASES[lang])) {
      if (LADDER_PHRASE_KEYS.has(key)) continue;
      for (const text of list) {
        if (!GAPPED.has(key)) { add(lang, text); continue; }
        if (key === 'shape') { Object.values(F.shapeNames).forEach((name) => add(lang, text.replace('{x}', name))); continue; }
        for (let n = 1; n <= 100; n++) {
          const line = text.replace('{x}', W(n));
          (splitAtNumber(line, lang) ?? [line]).forEach((p) => add(lang, p));
        }
      }
    }
    for (let n = 1; n <= 100; n++) add(lang, W(n));
    // Feeding: a lead, the number, the noun and a tail; the sentence is whole because the lead and tail are paired.
    for (const taker of Object.keys(TAKERS)) feedFrames(lang, taker).forEach(([lead, tail]) => { add(lang, lead); add(lang, tail); });
    for (const sc of FEED_SCENES) { add(lang, sc[lang].one); add(lang, sc[lang].many); }
    for (let n = 1; n <= 9; n++) {
      ADD_SCENES.forEach((sc) => { add(lang, sceneLine(lang, 'here', sc, n)); add(lang, sceneLine(lang, 'join', sc, n)); });
      TAKE_SCENES.forEach((sc) => { add(lang, sceneLine(lang, 'here', sc, n)); add(lang, sceneLine(lang, 'go', sc, n)); });
    }
  }
  // Mithu names each sticker when it is picked and when it is tapped in the book.
  for (const [, list] of STICKER_SETS) list.forEach(([, en, hi]) => { add('en', en); add('hi', hi); });
  // The garden's letters and picture words, spoken by the English voice, in both framings.
  for (const l of ABC_ORDER) {
    add('en', l);
    (PICTURE_WORDS[l] ?? [{ word: exampleWord(l) }]).forEach(({ word }) => { add('en', soundLine(l, word)); add('en', word); });
  }
  BLEND_WORDS.forEach((b) => add('en', b.word));
  // Akshar Pond is always Hindi.
  for (const [a, row] of Object.entries(AKSHAR)) {
    add('hi', a);
    for (const { word } of AKSHAR_WORDS[a] ?? []) { add('hi', `${a} ${STRINGS.hi.fromWord} ${word}`); add('hi', `${STRINGS.hi.fromWord} ${word}`); }
  }
  for (const w of [...JOIN_WORDS, ...MATRA_WORDS]) {
    add('hi', w.word);
    syllables(w.word).forEach((s) => add('hi', s));
  }
  const rung = rungLines();
  const extra = (lang) => [...rung[lang]].filter((text) => !out[lang].has(text)).map((text) => ({ lang, text, rung: true }));
  return [...out.en].map((text) => ({ lang: 'en', text })).concat([...out.hi].map((text) => ({ lang: 'hi', text })), extra('en'), extra('hi'));
}
