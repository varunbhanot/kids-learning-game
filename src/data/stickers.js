// The 96 stickers, six sets of 16, every one Emoji 14 or older so a tablet draws it. Saves hold the pictures
// themselves; the original 16 stay in the first set so every old sticker still has a name. `en` and `hi` are what Mithu says.
export const STICKER_SETS = [
  ['Magic', [
    ['🦄', 'unicorn', 'यूनिकॉर्न'], ['🧚', 'fairy', 'परी'], ['🌈', 'rainbow', 'इंद्रधनुष'], ['⭐', 'star', 'तारा'],
    ['🦋', 'butterfly', 'तितली'], ['🌸', 'blossom', 'फूल'], ['🏰', 'castle', 'महल'], ['👑', 'crown', 'ताज'],
    ['🌙', 'moon', 'चाँद'], ['🍄', 'mushroom', 'मशरूम'], ['🫧', 'bubbles', 'बुलबुले'], ['🪄', 'magic wand', 'जादू की छड़ी'],
    ['🐇', 'bunny', 'खरगोश'], ['🌷', 'tulip', 'ट्यूलिप'], ['🍭', 'lollipop', 'लॉलीपॉप'], ['✨', 'sparkles', 'चमक'],
  ]],
  ['Farm friends', [
    ['🐄', 'cow', 'गाय'], ['🐖', 'pig', 'सूअर'], ['🐑', 'sheep', 'भेड़'], ['🐓', 'rooster', 'मुर्गा'],
    ['🐣', 'chick', 'चूज़ा'], ['🐴', 'horse', 'घोड़ा'], ['🐶', 'puppy', 'कुत्ता'], ['🐱', 'kitten', 'बिल्ली'],
    ['🐹', 'hamster', 'हैम्स्टर'], ['🦆', 'duck', 'बत्तख'], ['🐐', 'goat', 'बकरी'], ['🐝', 'bee', 'मधुमक्खी'],
    ['🐞', 'ladybird', 'लेडीबर्ड'], ['🐌', 'snail', 'घोंघा'], ['🐢', 'turtle', 'कछुआ'], ['🦢', 'swan', 'हंस'],
  ]],
  ['Sea', [
    ['🐠', 'tropical fish', 'रंगीन मछली'], ['🐟', 'fish', 'मछली'], ['🐬', 'dolphin', 'डॉल्फ़िन'], ['🐳', 'whale', 'व्हेल'],
    ['🐙', 'octopus', 'ऑक्टोपस'], ['🦀', 'crab', 'केकड़ा'], ['🐚', 'shell', 'सीप'], ['🦭', 'seal', 'सील'],
    ['🐡', 'puffer fish', 'फुग्गा मछली'], ['🦞', 'lobster', 'झींगा मछली'], ['🪸', 'coral', 'मूँगा'], ['🌊', 'wave', 'लहर'],
    ['⛵', 'sailboat', 'नाव'], ['⚓', 'anchor', 'लंगर'], ['🦦', 'otter', 'ऊदबिलाव'], ['🦐', 'shrimp', 'झींगा'],
  ]],
  ['Garden and sky', [
    ['🌻', 'sunflower', 'सूरजमुखी'], ['🌼', 'daisy', 'गुलबहार'], ['🌹', 'rose', 'गुलाब'], ['🌺', 'hibiscus', 'गुड़हल'],
    ['🍀', 'clover', 'तिपतिया'], ['🌳', 'tree', 'पेड़'], ['🌴', 'palm tree', 'ताड़ का पेड़'], ['🌿', 'leaf', 'पत्ता'],
    ['🍁', 'maple leaf', 'पतझड़ का पत्ता'], ['☀️', 'sun', 'सूरज'], ['⛅', 'cloud', 'बादल'], ['☔', 'umbrella', 'छाता'],
    ['❄️', 'snowflake', 'बर्फ़ का फूल'], ['⛄', 'snowman', 'स्नोमैन'], ['🌵', 'cactus', 'कैक्टस'], ['🌱', 'seedling', 'पौधा'],
  ]],
  ['Yummy', [
    ['🍎', 'apple', 'सेब'], ['🍌', 'banana', 'केला'], ['🍓', 'strawberry', 'स्ट्रॉबेरी'], ['🍉', 'watermelon', 'तरबूज़'],
    ['🍇', 'grapes', 'अंगूर'], ['🍊', 'orange', 'संतरा'], ['🍒', 'cherries', 'चेरी'], ['🍑', 'peach', 'आड़ू'],
    ['🥕', 'carrot', 'गाजर'], ['🌽', 'corn', 'भुट्टा'], ['🍪', 'cookie', 'बिस्कुट'], ['🧁', 'cupcake', 'कपकेक'],
    ['🍦', 'ice cream', 'आइसक्रीम'], ['🍩', 'doughnut', 'डोनट'], ['🥭', 'mango', 'आम'], ['🍯', 'honey', 'शहद'],
  ]],
  ['Toys and trips', [
    ['🎈', 'balloon', 'गुब्बारा'], ['🎁', 'present', 'तोहफ़ा'], ['🎨', 'paints', 'रंग'], ['🎵', 'music', 'संगीत'],
    ['🎺', 'trumpet', 'तुरही'], ['🥁', 'drum', 'ढोल'], ['🪁', 'kite', 'पतंग'], ['⚽', 'ball', 'गेंद'],
    ['🚂', 'train', 'रेलगाड़ी'], ['🚗', 'car', 'गाड़ी'], ['🚀', 'rocket', 'रॉकेट'], ['✈️', 'aeroplane', 'हवाई जहाज़'],
    ['🚁', 'helicopter', 'हेलिकॉप्टर'], ['🚲', 'bicycle', 'साइकिल'], ['🧸', 'teddy bear', 'टेडी बियर'], ['🪀', 'yo-yo', 'योयो'],
  ]],
];

export const STICKERS = STICKER_SETS.flatMap(([, list]) => list.map(([emoji]) => emoji));
const NAMES = new Map(STICKER_SETS.flatMap(([, list]) => list.map(([emoji, en, hi]) => [emoji, { en, hi }])));
export const stickerName = (emoji, lang) => NAMES.get(emoji)?.[lang] ?? NAMES.get(emoji)?.en ?? '';

// Three stickers for the picker: ones she does not have first, then (once she has nearly all) ones she has.
export function stickerOptions(owned, random = Math.random) {
  const have = new Set(owned);
  const shuffle = (list) => list.map((s) => [random(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  return [...shuffle(STICKERS.filter((s) => !have.has(s))), ...shuffle(STICKERS.filter((s) => have.has(s)))].slice(0, 3);
}
