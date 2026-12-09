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

// More picture words for the aksharas that have common ones, beside the first word each has above. Every word
// begins with its akshar, is shown by an emoji and is free of brands, fear and meat. An akshar with no extra here
// has no other everyday word that an emoji can show.
const x = (word, wr, icon) => ({ word, wr, icon });
const MORE_WORDS = {
  'अ': [x('अखबार', 'akhbaar', '📰')], 'आ': [x('आलू', 'aaloo', '🥔'), x('आईना', 'aaina', '🪞')],
  'उ': [x('उपहार', 'uphaar', '🎁')], 'ऊ': [x('ऊन', 'oon', '🧶')], 'ओ': [x('ओस', 'os', '💧')], 'औ': [x('औजार', 'aujaar', '🔧')],
  'क': [x('केला', 'kelaa', '🍌'), x('कछुआ', 'kachhuaa', '🐢'), x('कलम', 'kalam', '🖊️')],
  'ख': [x('खीरा', 'kheeraa', '🥒'), x('खिलौना', 'khilaunaa', '🧸')],
  'ग': [x('गाय', 'gaay', '🐄'), x('गाजर', 'gaajar', '🥕'), x('गेंद', 'gend', '⚽')],
  'घ': [x('घड़ी', 'ghadi', '⏰'), x('घोड़ा', 'ghodaa', '🐴')],
  'च': [x('चाँद', 'chaand', '🌙'), x('चूहा', 'choohaa', '🐭')],
  'ज': [x('जूता', 'jootaa', '👟'), x('जिराफ', 'jiraaf', '🦒')],
  'झ': [x('झाड़ू', 'jhaadoo', '🧹')],
  'ट': [x('टोपी', 'topi', '🧢')], 'ड': [x('डिब्बा', 'dibbaa', '📦')],
  'त': [x('तारा', 'taaraa', '⭐'), x('तरबूज', 'tarbooz', '🍉')],
  'थ': [x('थैला', 'thailaa', '👜')],
  'द': [x('दूध', 'doodh', '🥛'), x('दीया', 'deeyaa', '🪔')],
  'ध': [x('धूप', 'dhoop', '🌞')],
  'न': [x('नारियल', 'naariyal', '🥥'), x('नाक', 'naak', '👃'), x('नल', 'nal', '🚰')],
  'प': [x('पेड़', 'ped', '🌳'), x('पत्ता', 'pattaa', '🍃')],
  'फ': [x('फल', 'phal', '🍑')],
  'ब': [x('बादल', 'baadal', '☁️'), x('बकरी', 'bakri', '🐐')],
  'भ': [x('भेड़', 'bhed', '🐑'), x('भुट्टा', 'bhuttaa', '🌽')],
  'म': [x('मोर', 'mor', '🦚')],
  'र': [x('रोटी', 'roti', '🫓')],
  'ल': [x('लकड़ी', 'lakdi', '🪵')],
  'श': [x('शहद', 'shahad', '🍯')],
  'स': [x('सूरज', 'sooraj', '☀️'), x('सीढ़ी', 'seedhi', '🪜')],
  'ह': [x('हाथ', 'haath', '✋')],
};

// Every picture word of an akshar, its first word first; none when no everyday word begins with the sound.
export const AKSHAR_WORDS = Object.fromEntries(Object.entries(AKSHAR).filter(([, r]) => r.first)
  .map(([a, r]) => [a, [{ word: r.word, wr: r.wr, icon: r.icon }, ...(MORE_WORDS[a] ?? [])]]));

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

// Rungs after the first words. Sources: NCERT's Class 1 Hindi book (Rimjhim) and NIPUN Bharat's Class 1 goals
// (read short words, then words with matras). `letters` are the consonants she must have met; every word is
// common, concrete, shown by an emoji and free of brands, fear and meat.
export const WORDS2 = [
  w('वन', 'van', '🌲', ['व', 'न']), w('रस', 'ras', '🧃', ['र', 'स']), w('पर', 'par', '🪶', ['प', 'र']),
  w('गज', 'gaj', '🐘', ['ग', 'ज']), w('जग', 'jag', '🫖', ['ज', 'ग']),
];
export const WORDS3 = [
  w('कमल', 'kamal', '🪷', ['क', 'म', 'ल']), w('नमक', 'namak', '🧂', ['न', 'म', 'क']),
  w('बतख', 'batakh', '🦆', ['ब', 'त', 'ख']), w('मटर', 'matar', '🫛', ['म', 'ट', 'र']),
  w('कलम', 'kalam', '🖊️', ['क', 'ल', 'म']), w('शहर', 'shahar', '🏙️', ['श', 'ह', 'र']),
];
export const MATRA_SHORT_WORDS = [
  w('किताब', 'kitaab', '📖', ['क', 'त', 'ब']), w('गिलास', 'gilaas', '🥛', ['ग', 'ल', 'स']),
  w('नीला', 'neelaa', '🔵', ['न', 'ल']), w('तितली', 'titli', '🦋', ['त', 'ल']),
  w('सूरज', 'sooraj', '☀️', ['स', 'र', 'ज']), w('फूल', 'phool', '🌼', ['फ', 'ल']),
  w('भालू', 'bhaaloo', '🐻', ['भ', 'ल']), w('पुल', 'pul', '🌉', ['प', 'ल']),
  w('गुलाब', 'gulaab', '🌹', ['ग', 'ल', 'ब']), w('झूला', 'jhoolaa', '🛝', ['झ', 'ल']),
];
export const MATRA_LONG_WORDS = [
  w('केला', 'kelaa', '🍌', ['क', 'ल']), w('शेर', 'sher', '🦁', ['श', 'र']), w('बैल', 'bail', '🐂', ['ब', 'ल']),
  w('मोर', 'mor', '🦚', ['म', 'र']), w('ढोल', 'dhol', '🥁', ['ढ', 'ल']), w('नौका', 'naukaa', '⛵', ['न', 'क']),
  w('पतंग', 'patang', '🪁', ['प', 'त', 'ग']), w('चंदा', 'chandaa', '🌙', ['च', 'द']),
  w('रोटी', 'roti', '🫓', ['र', 'ट']), w('बंदर', 'bandar', '🐒', ['ब', 'द', 'र']),
];
// Two-word phrases: the colour or taste comes with the picture of the thing.
export const HINDI_PHRASES = [
  w('लाल फल', 'laal phal', '🍎', ['ल', 'फ']), w('पीला केला', 'peelaa kelaa', '🍌', ['प', 'ल', 'क']),
  w('हरा खीरा', 'haraa kheeraa', '🥒', ['ह', 'र', 'ख']), w('मीठा रस', 'meethaa ras', '🧃', ['म', 'ठ', 'र', 'स']),
  w('लाल टमाटर', 'laal tamaatar', '🍅', ['ल', 'ट', 'म', 'र']), w('सफेद दूध', 'safed doodh', '🥛', ['स', 'फ', 'द', 'ध']),
  w('नीला पानी', 'neelaa paani', '💧', ['न', 'ल', 'प']), w('पीला फूल', 'peelaa phool', '🌼', ['प', 'ल', 'फ']),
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

// Syllables of a word made of consonants with an optional matra or anusvara: जल -> ज, ल; राजा -> रा, जा; पतंग -> प, तं, ग.
export const syllables = (word) => word.match(/[क-ह][\u093E-\u094C\u0902]?/g) ?? [];
