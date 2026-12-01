// Everything Mithu says. Spoken only; she never has to read it.
export const STRINGS = {
  en: {
    hello: (n) => (n ? `Hello ${n}! I am Mithu. Where shall we play?` : 'Hello! I am Mithu. Where shall we play?'),
    gardenWelcome: 'Welcome to the Sound Garden!',
    popAsk: 'Which flower says',
    ispyAsk: 'I spy with my little eye something that starts with',
    blendTail: 'Which one is it?',
    traceAsk: 'Let us draw this letter together. Follow the dots with your finger.',
    tryAgain: 'Oh, have another go!',
    cheer: ['Yay!', 'Wonderful!', 'You did it!', 'Hooray!'],
    glow: 'Look, it is shining. Tap the shiny one.',
    stickerAsk: 'Choose a sticker for your island!',
    stickerPlaced: 'It looks lovely on the island.',
    sunset: (n) => `The sun is going to sleep, and so am I. Goodnight${n ? ' ' + n : ''}. See you soon!`,
    sleeping: 'Shh, the island is sleeping. See you soon!',
    friendSleeping: 'My friend is still sleeping. Come back soon!',
    soundAs: (l, w) => `${l}, as in ${w}`,
  },
  hi: {
    hello: (n) => (n ? `नमस्ते ${n}! मैं मिठू हूँ। चलो कहाँ खेलें?` : 'नमस्ते! मैं मिठू हूँ। चलो कहाँ खेलें?'),
    gardenWelcome: 'साउंड गार्डन में स्वागत है!',
    popAsk: 'कौन सा फूल कहता है',
    ispyAsk: 'मैं देखता हूँ कुछ, जो इस से शुरू होता है',
    blendTail: 'कौन सा है?',
    traceAsk: 'चलो यह अक्षर बनाएँ। बिंदुओं के साथ उँगली चलाओ।',
    tryAgain: 'अरे, एक बार फिर!',
    cheer: ['वाह!', 'शाबाश!', 'तुमने कर दिखाया!', 'हुर्रे!'],
    glow: 'देखो, यह चमक रहा है। चमकने वाले को छुओ।',
    stickerAsk: 'अपने द्वीप के लिए स्टिकर चुनो!',
    stickerPlaced: 'द्वीप पर यह बहुत सुंदर लग रहा है।',
    sunset: (n) => `सूरज सोने जा रहा है, और मैं भी। शुभ रात्रि${n ? ' ' + n : ''}। फिर मिलेंगे!`,
    sleeping: 'श्श, द्वीप सो रहा है। फिर मिलेंगे!',
    friendSleeping: 'मेरा दोस्त अभी सो रहा है। जल्दी लौटना!',
    soundAs: (l, w) => `${l}, जैसे ${w}`,
  },
};
export const t = (lang) => STRINGS[lang] ?? STRINGS.en;

export const STICKERS = ['🦄', '🧚', '🌈', '⭐', '🦋', '🌸', '🏰', '👑', '🌙', '🍄', '🫧', '🪄', '🐇', '🌷', '🍭', '✨'];
