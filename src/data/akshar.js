// Akshar Pond content. Each akshar has a picture word; `r` is a roman spelling Mithu
// speaks through the English voice when the device has no Hindi voice.
export const SWAR = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'];
const VYANJAN = ['क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज', 'झ', 'ञ', 'ट', 'ठ', 'ड', 'ढ', 'ण', 'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह'];
export const CONJUNCTS = ['क्ष', 'त्र', 'ज्ञ', 'श्र'];

// The 14 letters the first words are made of come first among the consonants, so two-letter
// words open after about 18 aksharas rather than about 41 in plain क to ह order. All 33 are still taught.
const WORD_LETTERS = ['क', 'प', 'न', 'ल', 'ज', 'र', 'घ', 'फ', 'ब', 'स', 'ग', 'म', 'त', 'व'];
export const VYANJAN_ORDER = [...WORD_LETTERS, ...VYANJAN.filter((c) => !WORD_LETTERS.includes(c))];
export const AKSHAR_ORDER = [...SWAR, ...VYANJAN_ORDER, ...CONJUNCTS];

// first: false where no everyday word begins with the sound, so there is no first-sound picture.
const row = (r, word, wr, icon, first = true) => ({ r, word, wr, icon, first });
export const AKSHAR = {
  'अ': row('a', 'अनानास', 'anaanaas', '🍍'), 'आ': row('aa', 'आम', 'aam', '🥭'),
  'इ': row('i', 'इमारत', 'imaarat', '🏢'), 'ई': row('ee', 'ईंट', 'eent', '🧱'),
  'उ': row('u', 'उल्लू', 'ullu', '🦉'), 'ऊ': row('oo', 'ऊँट', 'oont', '🐪'),
  'ऋ': row('ri', 'ऋषि', 'rishi', '🧘'), 'ए': row('e', 'एक', 'ek', '☝️'),
  'ऐ': row('ai', 'ऐनक', 'ainak', '👓'), 'ओ': row('o', 'ओला', 'olaa', '🧊'),
  'औ': row('au', 'औरत', 'aurat', '👩'), 'अं': row('am', 'अंगूर', 'angoor', '🍇'),
  'अः': row('ah', 'पुनः', 'punah', '🔁', false),
  'क': row('ka', 'कमल', 'kamal', '🪷'), 'ख': row('kha', 'खरगोश', 'khargosh', '🐰'),
  'ग': row('ga', 'गमला', 'gamlaa', '🪴'), 'घ': row('gha', 'घर', 'ghar', '🏠'),
  'ङ': row('nga', 'पतङ्ग', 'patang', '🪁', false), 'च': row('cha', 'चम्मच', 'chammach', '🥄'),
  'छ': row('chha', 'छतरी', 'chhatri', '☂️'), 'ज': row('ja', 'जहाज', 'jahaaj', '🚢'),
  'झ': row('jha', 'झंडा', 'jhandaa', '🚩'), 'ञ': row('nya', 'मञ्च', 'manch', '🎭', false),
  'ट': row('ta', 'टमाटर', 'tamaatar', '🍅'), 'ठ': row('tha', 'ठेला', 'thelaa', '🛒'),
  'ड': row('da', 'डाक', 'daak', '📮'), 'ढ': row('dha', 'ढोल', 'dhol', '🥁'),
  'ण': row('na', 'बाण', 'baan', '🏹', false), 'त': row('ta', 'तितली', 'titli', '🦋'),
  'थ': row('tha', 'थाली', 'thaali', '🍽️'), 'द': row('da', 'दरवाजा', 'darwaaja', '🚪'),
  'ध': row('dha', 'धागा', 'dhaagaa', '🧵'), 'न': row('na', 'नाव', 'naav', '⛵'),
  'प': row('pa', 'पतंग', 'patang', '🪁'), 'फ': row('pha', 'फूल', 'phool', '🌼'),
  'ब': row('ba', 'बतख', 'batakh', '🦆'), 'भ': row('bha', 'भालू', 'bhaaloo', '🐻'),
  'म': row('ma', 'मछली', 'machhli', '🐟'), 'य': row('ya', 'यज्ञ', 'yagya', '🔥'),
  'र': row('ra', 'रेल', 'rel', '🚂'), 'ल': row('la', 'लहसुन', 'lahsun', '🧄'),
  'व': row('va', 'वन', 'van', '🌲'), 'श': row('sha', 'शेर', 'sher', '🦁'),
  'ष': row('sha', 'षट्कोण', 'shatkon', '🔷'), 'स': row('sa', 'सेब', 'seb', '🍎'),
  'ह': row('ha', 'हाथी', 'haathi', '🐘'),
  'क्ष': row('ksha', 'क्षत्रिय', 'kshatriya', '🛡️'), 'त्र': row('tra', 'त्रिशूल', 'trishool', '🔱'),
  'ज्ञ': row('gya', 'ज्ञानी', 'gyaani', '📚'), 'श्र': row('shra', 'श्रमिक', 'shramik', '👷'),
};

// Two-letter words without a matra, then the आ matra words. `letters` are the aksharas
// she must have met; a word is offered only when she has met all of them.
const w = (word, wr, icon, letters) => ({ word, wr, icon, letters });
export const JOIN_WORDS = [
  w('जल', 'jal', '💧', ['ज', 'ल']), w('घर', 'ghar', '🏠', ['घ', 'र']), w('नल', 'nal', '🚰', ['न', 'ल']),
  w('फल', 'phal', '🍑', ['फ', 'ल']), w('कप', 'kap', '☕', ['क', 'प']), w('बस', 'bas', '🚌', ['ब', 'स']),
];
export const MATRA_WORDS = [
  w('राजा', 'raajaa', '🤴', ['र', 'ज', 'आ']), w('गाना', 'gaanaa', '🎵', ['ग', 'न', 'आ']),
  w('पापा', 'paapaa', '👨', ['प', 'आ']), w('माला', 'maalaa', '📿', ['म', 'ल', 'आ']),
  w('ताला', 'taalaa', '🔒', ['त', 'ल', 'आ']), w('नाव', 'naav', '⛵', ['न', 'व', 'आ']),
];

export const eligibleWords = (words, met) => words.filter((x) => x.letters.every((l) => met.has(l)));

// Aksharas a Hindi voice says almost alike; a prompt never offers one as the other's distractor.
const ALIKE = [['अ', 'अं'], ['श', 'ष'], ['र', 'ऋ']];
// Without a Hindi voice Mithu reads the roman name, so letters sharing one (ta for ट and त) sound the same.
export function soundsAlike(a, b, hindiVoice) {
  if (a === b) return true;
  if (hindiVoice) return ALIKE.some((g) => g.includes(a) && g.includes(b));
  return AKSHAR[a].r === AKSHAR[b].r;
}

// Syllables of a word made of consonants with an optional आ matra: जल -> ज, ल; राजा -> रा, जा.
export const syllables = (word) => word.match(/[क-ह]ा?/g) ?? [];
