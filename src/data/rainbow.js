// Rainbow Hill content: the colours, the things that wear them, the kinds a thing can be sorted by and the
// pictures of where a thing is. Names are Mithu's own words in both languages. Everything here is plain data so the
// prompts built from it can be checked without a browser.
//
// The colours are the ten a Balvatika 3 (UKG) child names (NCERT Learning Outcomes, C-2.1), easiest first:
// the three primaries, then green and orange, then the rest. A few girls in a thousand see red and green alike,
// so the grown-up corner notes a lasting red and green mix-up (engine/learningmap.js) and no round pairs the two
// where only colour tells them apart.

export const COLOURS = [
  { id: 'red', en: 'red', hi: 'लाल', hex: '#e53935' },
  { id: 'yellow', en: 'yellow', hi: 'पीला', hex: '#fdd835' },
  { id: 'blue', en: 'blue', hi: 'नीला', hex: '#1e88e5' },
  { id: 'green', en: 'green', hi: 'हरा', hex: '#43a047' },
  { id: 'orange', en: 'orange', hi: 'नारंगी', hex: '#fb8c00' },
  { id: 'purple', en: 'purple', hi: 'बैंगनी', hex: '#8e24aa' },
  { id: 'pink', en: 'pink', hi: 'गुलाबी', hex: '#f48fb1' },
  { id: 'brown', en: 'brown', hi: 'भूरा', hex: '#795548' },
  { id: 'white', en: 'white', hi: 'सफ़ेद', hex: '#ffffff' },
  { id: 'black', en: 'black', hi: 'काला', hex: '#212121' },
];
export const COLOUR_IDS = COLOURS.map((c) => c.id);
export const colourById = (id) => COLOURS.find((c) => c.id === id);
export const colourWord = (id, lang) => colourById(id)[lang];

// Everyday things whose colour nobody argues about, five or four per colour. A hunt shows six of these.
export const COLOUR_THINGS = {
  red: ['🍎', '🍓', '🍅', '🌹', '🚒'],
  yellow: ['🍌', '🌻', '⭐', '🐥', '🍋'],
  blue: ['🐳', '🫐', '🚙', '🧢', '💧'],
  green: ['🐸', '🥒', '🌳', '🐢', '🥦'],
  orange: ['🍊', '🥕', '🎃', '🦊', '🧡'],
  purple: ['🍇', '🍆', '🔮', '💜'],
  pink: ['🐷', '🌸', '🦩', '🩷', '🎀'],
  brown: ['🐻', '🍫', '🥔', '🌰', '🧸'],
  white: ['🥚', '🦢', '⛄', '🤍', '🥛'],
  black: ['🎱', '🖤', '🎩', '🦇', '🕶️'],
};

// What a thing is, for sorting into baskets and for the odd one out. The first picture of each kind is only a
// basket's label, never an item to sort, so a basket does not show a thing that is also in the pile.
export const KINDS = {
  fruit: { label: '🍉', things: ['🍎', '🍌', '🍇', '🍓', '🍊', '🍐'] },
  animal: { label: '🦁', things: ['🐶', '🐱', '🐘', '🐸', '🐰', '🐯'] },
  vehicle: { label: '🚜', things: ['🚗', '🚌', '🚲', '✈️', '🚂', '🚁'] },
  flower: { label: '💐', things: ['🌸', '🌻', '🌹', '🌷', '🌼', '🪷'] },
};
export const KIND_IDS = Object.keys(KINDS);

// The pictures of where a thing is. A table can hold a thing on it or under it; a box, on it or in front of
// a thing hidden behind it. Each position has exactly one holder that shows it plainly.
export const POSITION_THINGS = [
  { id: 'ball', icon: '⚽', en: 'ball', hi: 'गेंद' },
  { id: 'cat', icon: '🐱', en: 'cat', hi: 'बिल्ली' },
  { id: 'bird', icon: '🐦', en: 'bird', hi: 'चिड़िया' },
];
export const HOLDERS = {
  table: { en: 'table', hi: 'मेज़', hiAt: 'मेज़' },
  box: { en: 'box', hi: 'डिब्बा', hiAt: 'डिब्बे' },
};
export const POSITIONS = ['on', 'under', 'behind'];
// Where each position can be drawn plainly: nothing sits under a box or behind an open table.
export const POSITION_HOLDERS = { on: ['table', 'box'], under: ['table'], behind: ['box'] };
const HI_REL = { on: 'पर', under: 'के नीचे', behind: 'के पीछे' };

// "the ball is on the table." / "गेंद मेज़ पर है।"
export function positionClause(lang, thing, rel, holder) {
  const t = POSITION_THINGS.find((x) => x.id === thing);
  const h = HOLDERS[holder];
  return lang === 'en' ? `the ${t.en} is ${rel} the ${h.en}.` : `${t.hi} ${h.hiAt} ${HI_REL[rel]} है।`;
}

// ---- the tracked skills ------------------------------------------------------------------------------------
// Each is one KILG-41 subject. A subject is tracked apart in each language, since knowing "red" says nothing about
// "लाल", so a name ends in :en or :hi. `order` lists the items it can introduce, easiest first.
export const GAMES = ['name', 'hunt', 'sort', 'odd', 'where'];
export const SORT_KEYS = ['kind2', 'colour2', 'kind3', 'colour3'];
export const ODD_KEYS = ['colour', 'size', 'kind'];

export const ORDERS = {
  name: COLOUR_IDS,
  hunt: COLOUR_IDS,
  sort: SORT_KEYS,
  odd: ODD_KEYS,
  where: POSITIONS,
};

export const LANGS = ['en', 'hi'];
export const subjectName = (game, lang) => `rainbow:${game}:${lang}`;
export const RAINBOW_SUBJECTS = GAMES.flatMap((g) => LANGS.map((l) => subjectName(g, l)));

// NCERT Learning Outcomes at the Foundational Stage, Balvatika 3: C-2.1 (sharp senses: names colours),
// C-8.1 (sorts into groups), C-7.1 (observes and tells apart), C-8.8 (positional words).
const tag = (goal, competency) => ({ goal, competency });
const GAME_TAG = {
  name: tag('CG-2', 'C-2.1'),
  hunt: tag('CG-2', 'C-2.1'),
  sort: tag('CG-8', 'C-8.1'),
  odd: tag('CG-7', 'C-7.1'),
  where: tag('CG-8', 'C-8.8'),
};
export const RAINBOW_TAGS = Object.fromEntries(RAINBOW_SUBJECTS.map((s) => [s, GAME_TAG[s.split(':')[1]]]));

// How the grown-up corner words each subject.
export const GAME_LABEL = {
  name: 'colour names', hunt: 'colour hunts', sort: 'sorting', odd: 'odd one out', where: 'on, under, behind',
};
const POSITION_SHOWN = { on: 'on', under: 'under', behind: 'behind' };
const KEY_SHOWN = { kind2: 'two kinds', colour2: 'two colours', kind3: 'three kinds', colour3: 'three colours', colour: 'colour', size: 'size', kind: 'kind' };
export function showItem(game, lang) {
  if (game === 'name' || game === 'hunt') return (id) => colourWord(id, 'en') + (lang === 'hi' ? ` (${colourWord(id, 'hi')})` : '');
  if (game === 'where') return (id) => POSITION_SHOWN[id];
  return (id) => KEY_SHOWN[id] ?? id;
}

// The red and green pairs a grown-up may want to know about (engine/learningmap.js colourNote).
export const RED_GREEN = LANGS.flatMap((l) => ['name', 'hunt'].map((g) => ({ subject: subjectName(g, l), a: 'red', b: 'green' })));
