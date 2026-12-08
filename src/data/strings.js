// Everything Mithu says that has one fixed wording. Spoken only; she never has to read it. Lines with several
// phrasings (questions, try again, glow, cheer, farm sentences) are in variety.js.
export const STRINGS = {
  en: {
    // The name sits between a lead and a tail so the device voice says only the name and clips say the rest.
    helloLead: 'Hello', helloTail: 'I am Mithu. Where shall we play?',
    hello: (n) => (n ? `Hello ${n}! I am Mithu. Where shall we play?` : 'Hello! I am Mithu. Where shall we play?'),
    gardenWelcome: 'Welcome to the Sound Garden!',
    stickerAsk: 'Choose a sticker for your island!',
    stickerPlaced: 'It looks lovely on the island.',
    sunsetLead: 'The sun is going to sleep, and so am I. Goodnight', sunsetTail: 'See you soon!',
    sunset: (n) => `The sun is going to sleep, and so am I. Goodnight${n ? ' ' + n : ''}. See you soon!`,
    friendSleeping: 'My friend is still sleeping. Come back soon!',
    soundJoin: 'as in',
    farm: {
      welcome: 'Welcome to the Counting Farm!',
      shapeNames: { circle: 'circle', square: 'square', triangle: 'triangle', rectangle: 'rectangle' },
    },
    fromWord: 'as in',
    pondWelcome: 'Welcome to Akshar Pond!',
  },
  hi: {
    helloLead: 'नमस्ते', helloTail: 'मैं मिठू हूँ। चलो कहाँ खेलें?',
    hello: (n) => (n ? `नमस्ते ${n}! मैं मिठू हूँ। चलो कहाँ खेलें?` : 'नमस्ते! मैं मिठू हूँ। चलो कहाँ खेलें?'),
    gardenWelcome: 'साउंड गार्डन में स्वागत है!',
    stickerAsk: 'अपने द्वीप के लिए स्टिकर चुनो!',
    stickerPlaced: 'द्वीप पर यह बहुत सुंदर लग रहा है।',
    sunsetLead: 'सूरज सोने जा रहा है, और मैं भी। शुभ रात्रि', sunsetTail: 'फिर मिलेंगे!',
    sunset: (n) => `सूरज सोने जा रहा है, और मैं भी। शुभ रात्रि${n ? ' ' + n : ''}। फिर मिलेंगे!`,
    friendSleeping: 'मेरा दोस्त अभी सो रहा है। जल्दी लौटना!',
    soundJoin: 'जैसे',
    farm: {
      welcome: 'काउंटिंग फार्म में स्वागत है!',
      shapeNames: { circle: 'गोला', square: 'चौकोर', triangle: 'त्रिकोण', rectangle: 'आयत' },
    },
    pondWelcome: 'अक्षर तालाब में स्वागत है!',
    fromWord: 'से',
  },
};
export const t = (lang) => STRINGS[lang] ?? STRINGS.en;

export const STICKERS = ['🦄', '🧚', '🌈', '⭐', '🦋', '🌸', '🏰', '👑', '🌙', '🍄', '🫧', '🪄', '🐇', '🌷', '🍭', '✨'];
