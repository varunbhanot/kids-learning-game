// Wonder Woods: what she knows about the world around her, one skill per item. Source: approved plan KILG-47
// (part wonder-woods): animal homes and babies, plants, weather and clothes, day and night, body and senses,
// safe and healthy choices, and simple cause and effect, taken from the Balvatika 3 outcomes for NCF-FS goals
// CG-1, 2, 6, 7 and 8 (see data/nep.js).
//
// The fairness rule of the plan holds for every item: one picture is right, she answers with a tap and never
// reads, three cards keep a lucky streak from reaching known on its own (the engine needs four days of first-try
// right answers), and a miss cannot come from mood or home habits. So no question asks what her family eats,
// wears or does; "healthy" and "safe" are facts, never a habit she is graded on.
//
// Two kinds of question:
//   map    each item has its own question and its own right picture ("Where does the fish live?" 🌊).
//          The other cards are the right pictures of items in the same `group`.
//   class  one question for the kind ("Which one is a fruit?"); each item is a member and the other cards are
//          `foils`, pictures that are not members. Foils are never tracked.
// Every question is said in English and in Hindi; each language is tracked on its own, so knowing the English
// question never marks the Hindi one known.

const q = (en, hi) => ({ en, hi });

// The NEP tag of each kind. The goal is the one the plan names; the competency is the nearest code NCERT lists
// under that goal. C-6.1, C-7.1, C-7.2 and C-8.10 were read from the Learning Outcomes document when the plan was
// made; C-1.2, C-1.3 and C-2.4 are the nearest codes under their goals and were not re-read against the PDF.
const NATURE = { goal: 'CG-6', competency: 'C-6.1' };
const OBSERVE = { goal: 'CG-7', competency: 'C-7.1' };
const CAUSE = { goal: 'CG-7', competency: 'C-7.2' };
const CLOTHES = { goal: 'CG-8', competency: 'C-8.10' };
const SENSES = { goal: 'CG-2', competency: 'C-2.4' };
const HEALTHY = { goal: 'CG-1', competency: 'C-1.2' };
const SAFE = { goal: 'CG-1', competency: 'C-1.3' };

const item = (id, icon, ask, extra = {}) => ({ id, icon, ask, ...extra });
const member = (id, icon) => ({ id, icon });

export const WOODS_KINDS = {
  homes: {
    type: 'map', label: 'animal homes', tag: NATURE,
    items: [
      item('bird', '🪺', q('Where does the bird live?', 'चिड़िया कहाँ रहती है?'), { show: '🐦' }),
      item('fish', '🌊', q('Where does the fish live?', 'मछली कहाँ रहती है?'), { show: '🐟' }),
      item('spider', '🕸️', q('Where does the spider live?', 'मकड़ी कहाँ रहती है?'), { show: '🕷️' }),
      item('rabbit', '🕳️', q('Where does the rabbit live?', 'खरगोश कहाँ रहता है?'), { show: '🐇' }),
      item('snail', '🐚', q('Where does the snail live?', 'घोंघा कहाँ रहता है?'), { show: '🐌' }),
    ],
  },
  babies: {
    type: 'map', label: 'animal babies', tag: NATURE,
    items: [
      item('hen', '🐥', q('Which one is the baby of the hen?', 'मुर्गी का बच्चा कौन सा है?'), { group: 'baby', show: '🐔' }),
      item('dog', '🐶', q('Which one is the baby of the dog?', 'कुत्ते का बच्चा कौन सा है?'), { group: 'baby', show: '🐕' }),
      item('cat', '🐱', q('Which one is the baby of the cat?', 'बिल्ली का बच्चा कौन सा है?'), { group: 'baby', show: '🐈' }),
      item('chick', '🐔', q('Which one is the mother of the chick?', 'चूज़े की माँ कौन सी है?'), { group: 'mother', show: '🐥' }),
      item('puppy', '🐕', q('Which one is the mother of the puppy?', 'पिल्ले की माँ कौन सी है?'), { group: 'mother', show: '🐶' }),
      item('kitten', '🐈', q('Which one is the mother of the kitten?', 'बिल्ली के बच्चे की माँ कौन सी है?'), { group: 'mother', show: '🐱' }),
    ],
  },
  eggs: {
    type: 'class', label: 'animals from eggs', tag: NATURE, ask: q('Which animal comes out of an egg?', 'कौन सा जानवर अंडे से निकलता है?'),
    items: [member('hen', '🐔'), member('duck', '🦆'), member('snake', '🐍'), member('frog', '🐸')],
    foils: [member('cow', '🐄'), member('dog', '🐕'), member('cat', '🐈'), member('elephant', '🐘'), member('horse', '🐎')],
  },
  sounds: {
    type: 'map', label: 'animal sounds', tag: NATURE,
    items: [
      item('cow', '🐄', q('Which animal says moo?', 'कौन सा जानवर मूँ मूँ कहता है?')),
      item('dog', '🐕', q('Which animal says woof?', 'कौन सा जानवर भौं भौं कहता है?')),
      item('cat', '🐈', q('Which animal says meow?', 'कौन सा जानवर म्याऊँ म्याऊँ कहता है?')),
      item('duck', '🦆', q('Which animal says quack?', 'कौन सा जानवर क्वैक क्वैक कहता है?')),
      item('sheep', '🐑', q('Which animal says baa?', 'कौन सा जानवर में में कहता है?')),
    ],
  },

  fruit: {
    type: 'class', label: 'fruits', tag: NATURE, ask: q('Which one is a fruit?', 'कौन सा फल है?'),
    items: [member('mango', '🥭'), member('banana', '🍌'), member('apple', '🍎'), member('grapes', '🍇')],
    foils: [member('carrot', '🥕'), member('potato', '🥔'), member('cabbage', '🥬'), member('broccoli', '🥦')],
  },
  vegetable: {
    type: 'class', label: 'vegetables', tag: NATURE, ask: q('Which one is a vegetable?', 'कौन सी सब्ज़ी है?'),
    items: [member('carrot', '🥕'), member('potato', '🥔'), member('cabbage', '🥬')],
    foils: [member('mango', '🥭'), member('banana', '🍌'), member('apple', '🍎'), member('grapes', '🍇')],
  },
  ontree: {
    type: 'class', label: 'grows on a tree', tag: NATURE, ask: q('Which one grows on a tree?', 'कौन सा पेड़ पर उगता है?'),
    items: [member('mango', '🥭'), member('apple', '🍎'), member('coconut', '🥥')],
    foils: [member('carrot', '🥕'), member('potato', '🥔'), member('cabbage', '🥬'), member('onion', '🧅')],
  },
  underground: {
    type: 'class', label: 'grows under the ground', tag: NATURE, ask: q('Which one grows under the ground?', 'कौन सा ज़मीन के नीचे उगता है?'),
    items: [member('carrot', '🥕'), member('potato', '🥔'), member('onion', '🧅')],
    foils: [member('mango', '🥭'), member('apple', '🍎'), member('coconut', '🥥'), member('cabbage', '🥬')],
  },
  needs: {
    type: 'class', label: 'what a plant needs', tag: NATURE, ask: q('Which one helps a plant grow?', 'पौधे को बढ़ने में कौन मदद करता है?'),
    items: [member('water', '💧'), member('sun', '☀️')],
    foils: [member('candy', '🍬'), member('toy', '🧸'), member('shoe', '👟')],
  },

  weather: {
    type: 'map', label: 'weather', tag: OBSERVE,
    items: [
      item('rain', '🌧️', q('Which picture shows rain?', 'कौन सी तस्वीर बारिश दिखाती है?')),
      item('sun', '☀️', q('Which picture shows a sunny day?', 'कौन सी तस्वीर धूप वाला दिन दिखाती है?')),
      item('wind', '🌬️', q('Which picture shows wind?', 'कौन सी तस्वीर हवा दिखाती है?')),
      item('cloud', '☁️', q('Which picture shows clouds?', 'कौन सी तस्वीर बादल दिखाती है?')),
    ],
  },
  season: {
    type: 'map', label: 'weather and clothes', tag: CLOTHES,
    items: [
      item('cold', '🧥', q('What do we wear when it is cold?', 'सर्दी में हम क्या पहनते हैं?'), { group: 'wear' }),
      item('rain', '☂️', q('What do we use when it rains?', 'बारिश में हम क्या इस्तेमाल करते हैं?'), { group: 'wear' }),
      item('hot', '👕', q('What do we wear when it is very hot?', 'बहुत गर्मी में हम क्या पहनते हैं?'), { group: 'wear' }),
      item('sweater', '❄️', q('When do we wear a woolly sweater?', 'ऊनी स्वेटर कब पहनते हैं?'), { group: 'when' }),
      item('umbrella', '🌧️', q('When do we use an umbrella?', 'छाता कब इस्तेमाल करते हैं?'), { group: 'when' }),
      item('sunhat', '☀️', q('When do we put on a sun hat?', 'धूप की टोपी कब पहनते हैं?'), { group: 'when' }),
    ],
  },

  order: {
    type: 'map', label: 'order of the day', tag: OBSERVE,
    items: [
      item('morning', '☀️', q('What comes after morning?', 'सुबह के बाद क्या आता है?'), { show: '🌅' }),
      item('noon', '🌇', q('What comes after noon?', 'दोपहर के बाद क्या आता है?'), { show: '☀️' }),
      item('evening', '🌃', q('What comes after evening?', 'शाम के बाद क्या आता है?'), { show: '🌇' }),
      item('night', '🌅', q('What comes after night?', 'रात के बाद क्या आता है?'), { show: '🌃' }),
    ],
  },
  nightsky: {
    type: 'class', label: 'the night sky', tag: OBSERVE, ask: q('Which one do we see in the sky at night?', 'रात के आसमान में हमें कौन सा दिखता है?'),
    items: [member('moon', '🌙'), member('stars', '⭐')],
    foils: [member('sun', '☀️'), member('rainbow', '🌈'), member('butterfly', '🦋')],
  },

  senses: {
    type: 'map', label: 'senses', tag: SENSES,
    items: [
      item('see', '👁️', q('What do we see with?', 'हम किससे देखते हैं?')),
      item('hear', '👂', q('What do we hear with?', 'हम किससे सुनते हैं?')),
      item('smell', '👃', q('What do we smell with?', 'हम किससे सूँघते हैं?')),
      item('taste', '👅', q('What do we taste with?', 'हम किससे स्वाद लेते हैं?')),
      item('touch', '✋', q('What do we touch with?', 'हम किससे छूते हैं?')),
    ],
  },
  soundmaker: {
    type: 'class', label: 'things that make a sound', tag: SENSES, ask: q('Which one makes a sound we can hear?', 'कौन सी चीज़ आवाज़ करती है जो हम सुन सकते हैं?'),
    items: [member('bell', '🔔'), member('drum', '🥁'), member('trumpet', '🎺')],
    foils: [member('stone', '🪨'), member('book', '📖'), member('teddy', '🧸')],
  },
  cold: {
    type: 'class', label: 'things that feel cold', tag: SENSES, ask: q('Which one feels cold?', 'कौन सी चीज़ ठंडी लगती है?'),
    items: [member('ice', '🧊'), member('icecream', '🍦')],
    foils: [member('tea', '☕'), member('soup', '🍲'), member('sun', '☀️')],
  },

  playsafe: {
    type: 'class', label: 'safe to play with', tag: SAFE, ask: q('Which one is safe to play with?', 'कौन सी चीज़ खेलने के लिए सुरक्षित है?'),
    items: [member('ball', '⚽'), member('teddy', '🧸'), member('blocks', '🧱')],
    foils: [member('knife', '🔪'), member('plug', '🔌'), member('fire', '🔥')],
  },
  notouch: {
    type: 'class', label: 'not to touch alone', tag: SAFE, ask: q('Which one should we not touch without a grown-up?', 'बड़ों के बिना हमें कौन सी चीज़ नहीं छूनी चाहिए?'),
    items: [member('knife', '🔪'), member('plug', '🔌'), member('fire', '🔥'), member('pills', '💊')],
    foils: [member('ball', '⚽'), member('teddy', '🧸'), member('blocks', '🧱')],
  },
  healthy: {
    type: 'class', label: 'food that helps us grow', tag: HEALTHY, ask: q('Which one helps us grow strong?', 'कौन सी चीज़ हमें मज़बूत बनाने में मदद करती है?'),
    items: [member('apple', '🍎'), member('carrot', '🥕'), member('banana', '🍌')],
    foils: [member('candy', '🍬'), member('chips', '🍟'), member('cake', '🍰')],
  },
  habits: {
    type: 'map', label: 'healthy habits', tag: HEALTHY,
    items: [
      item('soap', '🧼', q('What do we use to wash our hands?', 'हाथ धोने के लिए हम क्या इस्तेमाल करते हैं?')),
      item('brush', '🪥', q('What do we use to clean our teeth?', 'दाँत साफ़ करने के लिए हम क्या इस्तेमाल करते हैं?')),
      item('water', '💧', q('What do we drink when we are thirsty?', 'प्यास लगने पर हम क्या पीते हैं?')),
      item('helmet', '⛑️', q('What do we wear on our head to ride a bike safely?', 'साइकिल सुरक्षित चलाने के लिए हम सिर पर क्या पहनते हैं?')),
    ],
  },

  float: {
    type: 'class', label: 'floats', tag: CAUSE, ask: q('Which one floats on water?', 'कौन सी चीज़ पानी पर तैरती है?'),
    items: [member('leaf', '🍃'), member('boat', '⛵'), member('ball', '⚽')],
    foils: [member('stone', '🪨'), member('coin', '🪙'), member('key', '🔑')],
  },
  sink: {
    type: 'class', label: 'sinks', tag: CAUSE, ask: q('Which one sinks in water?', 'कौन सी चीज़ पानी में डूबती है?'),
    items: [member('stone', '🪨'), member('coin', '🪙'), member('key', '🔑')],
    foils: [member('leaf', '🍃'), member('boat', '⛵'), member('ball', '⚽')],
  },
  melts: {
    type: 'class', label: 'melts in the sun', tag: CAUSE, ask: q('Which one melts in the hot sun?', 'कौन सी चीज़ तेज़ धूप में पिघलती है?'),
    items: [member('ice', '🧊'), member('icecream', '🍦'), member('chocolate', '🍫')],
    foils: [member('stone', '🪨'), member('coin', '🪙'), member('key', '🔑')],
  },
  effect: {
    type: 'map', label: 'what happens next', tag: CAUSE,
    items: [
      item('clouds', '🌧️', q('Dark clouds fill the sky. What comes next?', 'आसमान में काले बादल छा गए। आगे क्या होगा?'), { show: '🌥️' }),
      item('seed', '🌱', q('We water a seed every day. What grows?', 'हम रोज़ बीज में पानी डालते हैं। क्या उगता है?'), { show: '🌰' }),
      item('ice', '💧', q('The ice sits in the hot sun. What does it become?', 'बर्फ़ तेज़ धूप में रखी है। वह क्या बन जाती है?'), { show: '🧊' }),
    ],
  },
};

// The seven doors of the Woods menu; each asks about its kinds in turn.
export const WOODS_TOPICS = [
  { id: 'animals', label: 'Animals', icon: '🐾', kinds: ['homes', 'babies', 'eggs', 'sounds'] },
  { id: 'plants', label: 'Plants', icon: '🌱', kinds: ['fruit', 'vegetable', 'ontree', 'underground', 'needs'] },
  { id: 'weather', label: 'Weather', icon: '🌦️', kinds: ['weather', 'season'] },
  { id: 'daynight', label: 'Day and night', icon: '🌙', kinds: ['order', 'nightsky'] },
  { id: 'body', label: 'Body and senses', icon: '👂', kinds: ['senses', 'soundmaker', 'cold'] },
  { id: 'safe', label: 'Safe and healthy', icon: '🛡️', kinds: ['playsafe', 'notouch', 'healthy', 'habits'] },
  { id: 'why', label: 'Why?', icon: '🔍', kinds: ['float', 'sink', 'melts', 'effect'] },
];

export const WOODS_KIND_NAMES = Object.keys(WOODS_KINDS);
export const WOODS_LANGS = ['en', 'hi'];
export const woodsSubject = (kind, lang) => `woods:${kind}:${lang}`;
// 'woods:homes:hi' -> { kind: 'homes', lang: 'hi' }, or null for any other subject.
export function parseWoodsSubject(name) {
  const m = /^woods:([a-z]+):(en|hi)$/.exec(name);
  return m && WOODS_KINDS[m[1]] ? { kind: m[1], lang: m[2] } : null;
}
export const topicOf = (id) => WOODS_TOPICS.find((t) => t.id === id) ?? null;
export const kindOrder = (kind) => WOODS_KINDS[kind].items.map((i) => i.id);
export const woodsItemCount = () => WOODS_KIND_NAMES.reduce((n, k) => n + WOODS_KINDS[k].items.length, 0);
// The picture an item answers with, for the grown-up view.
export const itemIcon = (kind, id) => WOODS_KINDS[kind].items.find((i) => i.id === id)?.icon ?? id;
// What the grown-up corner calls a skill: a thing with its picture ("🥭 mango"), or the animal or object a
// question is about ("fish").
export const skillName = (kind, id) => (WOODS_KINDS[kind].type === 'class' ? `${itemIcon(kind, id)} ${id}` : id);
