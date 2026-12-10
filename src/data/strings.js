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
    woodsWelcome: 'Welcome to Wonder Woods!',
    rainbow: { welcome: 'Welcome to Rainbow Hill!' },
    and: 'and',
    // Said once on the island when the next rung of a play spot wakes.
    woke: { garden: 'Something new woke up in the garden!', pond: 'Something new woke up at the pond!', farm: 'Something new woke up on the farm!', rainbow: 'Something new woke up on Rainbow Hill!' },
    // Said once a session on the island when Mithu suggests where to play; she still chooses.
    suggest: {
      garden: 'Shall we visit the Sound Garden?', pond: 'Shall we visit Akshar Pond?', farm: 'Shall we visit the Counting Farm?',
      story: 'Shall we visit the Story Nest?', rainbow: 'Shall we visit Rainbow Hill?', woods: 'Shall we visit Wonder Woods?', art: 'Shall we visit the Art and Music corner?',
    },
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
    woodsWelcome: 'वंडर वुड्स में स्वागत है!',
    rainbow: { welcome: 'रेनबो हिल में स्वागत है!' },
    fromWord: 'से',
    and: 'और',
    woke: { garden: 'बगीचे में कुछ नया जाग गया!', pond: 'तालाब पर कुछ नया जाग गया!', farm: 'खेत पर कुछ नया जाग गया!', rainbow: 'रेनबो हिल पर कुछ नया जाग गया!' },
    suggest: {
      garden: 'चलो साउंड गार्डन चलें?', pond: 'चलो अक्षर तालाब चलें?', farm: 'चलो काउंटिंग फार्म चलें?',
      story: 'चलो स्टोरी नेस्ट चलें?', rainbow: 'चलो रेनबो हिल चलें?', woods: 'चलो वंडर वुड्स चलें?', art: 'चलो कला और संगीत के कोने में चलें?',
    },
  },
};
export const t = (lang) => STRINGS[lang] ?? STRINGS.en;

