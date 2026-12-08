// The things the Counting Farm counts, in the unicorn-and-fairy theme. Each is common, concrete, shown by an
// emoji, and free of brands, fear and meat. A scene is spoken from short clips (the number, then the noun or
// a whole short sentence), so one list serves every number without a clip for each count.
// en: `one`/`many` name the thing; `here` is what it is doing where it sits (singular, plural).
// hi: the same, written out because Hindi verbs agree with the noun; `f` marks a feminine noun.
const scene = (id, icon, en, hi) => ({ id, icon, en, hi });
export const SCENES = {
  star: scene('star', '⭐', { one: 'star', many: 'stars', here: ['is twinkling in the sky', 'are twinkling in the sky'] },
    { one: 'तारा', many: 'तारे', f: false, here: ['आसमान में चमक रहा है', 'आसमान में चमक रहे हैं'] }),
  apple: scene('apple', '🍎', { one: 'apple', many: 'apples', here: ['is hanging on the tree', 'are hanging on the tree'] },
    { one: 'सेब', many: 'सेब', f: false, here: ['पेड़ पर लटक रहा है', 'पेड़ पर लटक रहे हैं'] }),
  carrot: scene('carrot', '🥕', { one: 'carrot', many: 'carrots', here: ['is growing in the garden', 'are growing in the garden'] },
    { one: 'गाजर', many: 'गाजरें', f: true, here: ['बगीचे में उग रही है', 'बगीचे में उग रही हैं'] }),
  shell: scene('shell', '🐚', { one: 'shell', many: 'shells', here: ['is lying on the shore', 'are lying on the shore'] },
    { one: 'सीप', many: 'सीपें', f: true, here: ['किनारे पर पड़ी है', 'किनारे पर पड़ी हैं'] }),
  flower: scene('flower', '🌸', { one: 'flower', many: 'flowers', here: ['is blooming in the garden', 'are blooming in the garden'] },
    { one: 'फूल', many: 'फूल', f: false, here: ['बगीचे में खिल रहा है', 'बगीचे में खिल रहे हैं'] }),
  cupcake: scene('cupcake', '🧁', { one: 'cupcake', many: 'cupcakes', here: ['is on the table', 'are on the table'] },
    { one: 'कपकेक', many: 'कपकेक', f: false, here: ['मेज़ पर रखा है', 'मेज़ पर रखे हैं'] }),
  duck: scene('duck', '🦆', { one: 'duck', many: 'ducks', here: ['is swimming in the pond', 'are swimming in the pond'] },
    { one: 'बत्तख', many: 'बत्तखें', f: true, here: ['तालाब में तैर रही है', 'तालाब में तैर रही हैं'] }),
  bird: scene('bird', '🐦', { one: 'bird', many: 'birds', here: ['is sitting on the fence', 'are sitting on the fence'] },
    { one: 'चिड़िया', many: 'चिड़ियाँ', f: true, here: ['बाड़ पर बैठी है', 'बाड़ पर बैठी हैं'] }),
};

const ids = (...x) => x.map((i) => SCENES[i]);
export const THINGS = ids('star', 'apple', 'carrot', 'shell', 'flower', 'cupcake');
export const ADD_SCENES = [...THINGS, SCENES.duck];
export const TAKE_SCENES = [...THINGS, SCENES.bird];

// Who is given the things when feeding: a bunny takes food, a fairy takes the sparkly ones.
export const TAKERS = {
  bunny: { id: 'bunny', icon: '🐰', en: 'the bunny', hi: 'खरगोश' },
  fairy: { id: 'fairy', icon: '🧚', en: 'the fairy', hi: 'परी' },
};
export const FEED_SCENES = [
  { ...SCENES.apple, taker: 'bunny' }, { ...SCENES.carrot, taker: 'bunny' }, { ...SCENES.cupcake, taker: 'bunny' },
  { ...SCENES.star, taker: 'fairy' }, { ...SCENES.flower, taker: 'fairy' }, { ...SCENES.shell, taker: 'fairy' },
];
