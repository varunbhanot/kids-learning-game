// The variety pack: every question, try-again, glow and cheer has three phrasings in English and in Hindi, and a
// farm scene is told in short clips around the number. `phrase` never gives the same phrasing twice in a row.
// {x} stands for a number word or a shape name that the game fills in.
import { rotator } from '../engine/rotate.js';
import { numberWord } from './numbers.js';
import { TAKERS } from './scenes.js';
import { PICTURE_WORDS } from './phonics.js';

export const PHRASES = {
  en: {
    popAsk: ['Which flower says', 'Can you find the flower that says', 'Tap the flower that says'],
    ispyAsk: ['I spy with my little eye something that starts with', 'Look around! I spy something that starts with', 'Can you spot a picture that starts with'],
    blendTail: ['Which one is it?', 'Can you find it?', 'Which picture is it?'],
    traceAsk: ['Let us draw this letter together. Follow the dots with your finger.', 'Time to draw! Trace this letter with your finger.', 'Let us make this letter. Slide your finger along the dots.'],
    tryAgain: ['Oh, have another go!', 'Nearly! Try once more.', 'That is alright. Let us look again.'],
    glow: ['Look, it is shining. Tap the shiny one.', 'See the sparkle? Tap the one that glows.', 'Here is a clue! Tap the glowing one.'],
    cheer: ['Yay!', 'Wonderful!', 'You did it!', 'Hooray!'],
    howMany: ['How many are there? Tap the number.', 'Count them with your eyes. Which number is it?', 'How many can you see? Tap the number.'],
    findNumber: ['Can you find the number {x}?', 'Please tap the number {x}.', 'Where is the number {x}?'],
    more: ['Which basket has more?', 'Tap the basket that has more.', 'Where are there more? Tap that basket.'],
    fewer: ['Which basket has fewer?', 'Tap the basket that has fewer.', 'Where are there fewer? Tap that basket.'],
    nowAdd: ['How many are there now?', 'Count them all. How many now?', 'Now how many do we have?'],
    nowTake: ['How many are left?', 'Count what is left. How many?', 'How many are still here?'],
    pattern: ['Look at the beads. Which bead comes next?', 'What comes next in the pattern? Tap the bead.', 'Can you finish the pattern? Tap the next bead.'],
    shape: ['Find every {x}. Some are big, some are small, and some are turned around.', 'Tap every {x} you can see. Look for big, small and turned ones.', 'Look carefully! Find each {x}, however big or small.'],
    thanks: ['Thank you, that is just right!', 'Lovely, thank you so much!', 'Oh, how kind. Thank you!'],
    catchAsk: ['Which letter is', 'Can you find the letter', 'Tap the letter'],
    firstAsk: ['Which picture starts with the sound', 'Tap the picture that starts with the sound', 'Can you find a picture that starts with'],
    joinAsk: ['Let us join the letters. Which picture is', 'Put the letters together. Which picture is', 'Join these letters. Which picture is'],
    joinLetters: ['Let us join the letters.', 'Put the letters together.', 'Join these letters.'],
    joinTail: ['Which one is it?', 'Can you find it?', 'Which picture is it?'],
    matraAsk: ['Which picture is', 'Can you find the picture of', 'Tap the picture of'],
    pondTraceAsk: ['Let us draw this letter together. Follow the dots with your finger. The line on top comes last.', 'Time to draw! Trace this letter with your finger. Draw the line on top last.', 'Let us make this letter. Slide your finger along the dots, and finish with the line on top.'],
    readAsk: ['Read the word. Which picture is it?', 'Can you read this word? Find its picture.', 'Look at the word. Tap the picture that matches.'],
    wordAsk: ['Can you find the word', 'Tap the word', 'Where is the word'],
    nbBefore: ['What number comes before', 'Which number is just before', 'Tap the number that comes before'],
    nbAfter: ['What number comes after', 'Which number is just after', 'Tap the number that comes after'],
    nbBetween: ['What number is between', 'Which number hides between', 'Tap the number that is between'],
    sameAsk: ['Find the group that has the same number.', 'Which group matches? Tap the same number.', 'Tap the group with just as many.'],
    longAsk: ['Which ribbon is longer?', 'Tap the longer ribbon.', 'Which one is longer? Tap it.'],
    shortAsk: ['Which ribbon is shorter?', 'Tap the shorter ribbon.', 'Which one is shorter? Tap it.'],
    tallAsk: ['Which tower is taller?', 'Tap the taller tower.', 'Which one is taller? Tap it.'],
    lowAsk: ['Which tower is shorter?', 'Tap the shorter tower.', 'Which tower is the lowest? Tap it.'],
    shapeFind: ['Which one is shaped like a {x}?', 'Tap the picture that looks like a {x}.', 'Can you find the {x} in these pictures?'],
    tensAsk: ['Each bundle is ten. How many in all?', 'Count the bundles of ten and the ones. How many?', 'Tens and ones! How many altogether?'],
    skipLead: ['Let us count in jumps.', 'Count with me, jumping ahead.', 'Hop along the numbers with me.'],
    skipTail: ['What number comes next?', 'Which number is next? Tap it.', 'What comes next in the jumps?'],
    rbName: ['Which colour is', 'Can you find the colour', 'Tap the colour'],
    rbHunt: ['Find everything that is', 'Tap every thing that is', 'Look for all the things that are'],
    rbSortColour: ['Sort them! Put each one in the basket with its colour.', 'Which basket does it go in? Match the colour.', 'Help me tidy up! Put each one with its own colour.'],
    rbSortKind: ['Sort them! Put each one in the basket where it belongs.', 'Which basket does it go in? Put it with its friends.', 'Help me tidy up! Put each one with the same kind.'],
    rbOdd: ['Which one is different? Tap it.', 'One of these does not belong. Can you find it?', 'Look closely! Tap the odd one out.'],
    rbWhere: ['Look closely. Tap the picture where', 'Which picture is right? Tap the picture where', 'Find the picture where'],
  },
  hi: {
    popAsk: ['कौन सा फूल कहता है', 'वह फूल ढूँढो जो कहता है', 'उस फूल को छुओ जो कहता है'],
    ispyAsk: ['मैं देखती हूँ कुछ, जो इस से शुरू होता है', 'चारों ओर देखो! मुझे कुछ दिखा, जो इससे शुरू होता है', 'क्या तुम वह चित्र ढूँढ सकते हो जो इससे शुरू होता है'],
    blendTail: ['कौन सा है?', 'क्या तुम इसे ढूँढ सकते हो?', 'कौन सा चित्र है?'],
    traceAsk: ['चलो यह अक्षर बनाएँ। बिंदुओं के साथ उँगली चलाओ।', 'चलो लिखें! इस अक्षर पर उँगली फिराओ।', 'आओ इस अक्षर को बनाएँ। बिंदुओं पर उँगली सरकाओ।'],
    tryAgain: ['अरे, एक बार फिर!', 'बस ज़रा सा! एक बार और कोशिश करो।', 'कोई बात नहीं। चलो फिर से देखें।'],
    glow: ['देखो, यह चमक रहा है। चमकने वाले को छुओ।', 'चमक दिख रही है? जो चमक रहा है उसे छुओ।', 'यह लो इशारा! चमकने वाले को छुओ।'],
    cheer: ['वाह!', 'शाबाश!', 'तुमने कर दिखाया!', 'हुर्रे!'],
    howMany: ['कितने हैं? संख्या को छुओ।', 'आँखों से गिनो। कौन सी संख्या है?', 'कितने दिख रहे हैं? संख्या को छुओ।'],
    findNumber: ['क्या तुम संख्या {x} ढूँढ सकते हो?', 'कृपया संख्या {x} को छुओ।', 'संख्या {x} कहाँ है?'],
    more: ['किस टोकरी में ज़्यादा हैं?', 'जिस टोकरी में ज़्यादा हैं, उसे छुओ।', 'ज़्यादा कहाँ हैं? उस टोकरी को छुओ।'],
    fewer: ['किस टोकरी में कम हैं?', 'जिस टोकरी में कम हैं, उसे छुओ।', 'कम कहाँ हैं? उस टोकरी को छुओ।'],
    nowAdd: ['अब कितने हैं?', 'सबको गिनो। अब कितने हैं?', 'अब हमारे पास कितने हैं?'],
    nowTake: ['कितने बचे हैं?', 'जो बचे हैं उन्हें गिनो। कितने हैं?', 'अभी कितने यहाँ हैं?'],
    pattern: ['मनकों को देखो। आगे कौन सा मनका आएगा?', 'आगे क्या आएगा? मनके को छुओ।', 'क्या तुम पैटर्न पूरा कर सकते हो? अगला मनका छुओ।'],
    shape: ['हर {x} ढूँढो। कुछ बड़े हैं, कुछ छोटे, और कुछ घूमे हुए।', 'जो भी {x} दिखें, सबको छुओ। बड़े, छोटे और घूमे हुए भी देखो।', 'ध्यान से देखो! हर {x} ढूँढो, चाहे बड़ा हो या छोटा।'],
    thanks: ['धन्यवाद, यह एकदम सही है!', 'वाह, बहुत-बहुत धन्यवाद!', 'अरे वाह, कितना अच्छा लगा। धन्यवाद!'],
    catchAsk: ['कौन सा अक्षर है?', 'क्या तुम यह अक्षर ढूँढ सकते हो?', 'इस अक्षर को छुओ।'],
    firstAsk: ['कौन सी चीज़ इस अक्षर से शुरू होती है?', 'किस चित्र का नाम इस अक्षर से शुरू होता है?', 'इस अक्षर से कौन सा चित्र शुरू होता है? उसे छुओ।'],
    joinAsk: ['चलो अक्षर जोड़ें।', 'अक्षरों को जोड़कर देखो।', 'आओ, अक्षरों को मिलाएँ।'],
    joinLetters: ['चलो अक्षर जोड़ें।', 'अक्षरों को जोड़कर देखो।', 'आओ, अक्षरों को मिलाएँ।'],
    joinTail: ['कौन सा चित्र है?', 'यह कौन सा चित्र है?', 'किस चित्र का नाम है?'],
    matraAsk: ['चलो पढ़ें।', 'आओ, इसे पढ़ें।', 'इसे पढ़कर देखो।'],
    pondTraceAsk: ['चलो यह अक्षर बनाएँ। बिंदुओं के साथ उँगली चलाओ। ऊपर की लाइन सबसे आख़िर में।', 'चलो लिखें! इस अक्षर पर उँगली फिराओ। ऊपर की लाइन आख़िर में खींचो।', 'आओ इस अक्षर को बनाएँ। बिंदुओं पर उँगली सरकाओ, और ऊपर की लाइन सबसे आख़िर में खींचो।'],
    readAsk: ['शब्द पढ़ो। कौन सा चित्र है?', 'क्या तुम यह शब्द पढ़ सकते हो? उसका चित्र ढूँढो।', 'शब्द को देखो। जो चित्र मेल खाता है उसे छुओ।'],
    wordAsk: ['क्या तुम यह शब्द ढूँढ सकते हो', 'इस शब्द को छुओ', 'यह शब्द कहाँ है'],
    nbBefore: ['से पहले कौन सी संख्या आती है?', 'से ठीक पहले कौन सी संख्या है?', 'से पहले वाली संख्या को छुओ।'],
    nbAfter: ['के बाद कौन सी संख्या आती है?', 'के ठीक बाद कौन सी संख्या है?', 'के बाद वाली संख्या को छुओ।'],
    nbBetween: ['के बीच कौन सी संख्या है?', 'के बीच में कौन सी संख्या छिपी है?', 'के बीच वाली संख्या को छुओ।'],
    sameAsk: ['वह समूह ढूँढो जिसमें उतने ही हैं।', 'कौन सा समूह मेल खाता है? उतने ही वाला छुओ।', 'जितने ऊपर हैं, उतने वाले समूह को छुओ।'],
    longAsk: ['कौन सा फीता ज़्यादा लंबा है?', 'ज़्यादा लंबे फीते को छुओ।', 'कौन सा ज़्यादा लंबा है? उसे छुओ।'],
    shortAsk: ['कौन सा फीता ज़्यादा छोटा है?', 'ज़्यादा छोटे फीते को छुओ।', 'कौन सा ज़्यादा छोटा है? उसे छुओ।'],
    tallAsk: ['कौन सा मीनार ज़्यादा ऊँचा है?', 'ज़्यादा ऊँचे मीनार को छुओ।', 'कौन सा ज़्यादा ऊँचा है? उसे छुओ।'],
    lowAsk: ['कौन सा मीनार ज़्यादा नीचा है?', 'ज़्यादा नीचे मीनार को छुओ।', 'कौन सा सबसे नीचा है? उसे छुओ।'],
    shapeFind: ['कौन सी चीज़ {x} जैसी है?', 'वह चित्र छुओ जो {x} जैसा दिखता है।', 'क्या तुम इन चित्रों में {x} ढूँढ सकते हो?'],
    tensAsk: ['हर गुच्छे में दस हैं। सब मिलाकर कितने हैं?', 'दस के गुच्छे और इकाइयाँ गिनो। कितने हैं?', 'दहाई और इकाई! कुल कितने हैं?'],
    skipLead: ['चलो कूद-कूद कर गिनें।', 'मेरे साथ गिनो, आगे कूदते हुए।', 'मेरे साथ संख्याओं पर कूदो।'],
    skipTail: ['अगली संख्या कौन सी है?', 'अगली संख्या कौन सी आएगी? उसे छुओ।', 'कूदने में आगे क्या आएगा?'],
    rbName: ['रंग कौन सा है?', 'रंग ढूँढ सकते हो?', 'रंग को छुओ।'],
    rbHunt: ['रंग की हर चीज़ ढूँढो।', 'रंग की सारी चीज़ें छुओ।', 'रंग वाली हर चीज़ ढूँढो।'],
    rbSortColour: ['छाँटो! हर चीज़ को उसी रंग की टोकरी में रखो।', 'यह किस टोकरी में जाएगा? रंग मिलाओ।', 'सफ़ाई में मेरी मदद करो! हर चीज़ को उसके रंग के साथ रखो।'],
    rbSortKind: ['छाँटो! हर चीज़ को उसकी सही टोकरी में रखो।', 'यह किस टोकरी में जाएगा? इसे इसके दोस्तों के साथ रखो।', 'सफ़ाई में मेरी मदद करो! एक जैसी चीज़ें साथ रखो।'],
    rbOdd: ['कौन सा अलग है? उसे छुओ।', 'इनमें से एक अलग है। क्या तुम उसे ढूँढ सकते हो?', 'ध्यान से देखो! अलग वाले को छुओ।'],
    rbWhere: ['ध्यान से देखो। वह चित्र छुओ जिसमें', 'कौन सा चित्र सही है? वह चित्र छुओ जिसमें', 'वह चित्र ढूँढो जिसमें'],
  },
};

// The words with a {x} gap, for the lines list.
export const GAPPED = new Set(['findNumber', 'shape', 'shapeFind']);
// The phrasings the skill ladder added; their clips are listed apart (see audio/lines.js).
export const LADDER_PHRASE_KEYS = new Set(['readAsk', 'wordAsk', 'nbBefore', 'nbAfter', 'nbBetween', 'sameAsk', 'longAsk', 'shortAsk', 'tallAsk', 'lowAsk', 'shapeFind', 'tensAsk', 'skipLead', 'skipTail', 'rbName', 'rbHunt', 'rbSortColour', 'rbSortKind', 'rbOdd', 'rbWhere']);
// Phrasings whose gap is a shape's name, not a number.
export const SHAPE_GAPPED = new Set(['shape', 'shapeFind']);

const fill = (text, x) => (x === undefined ? text : text.replace('{x}', x));

// One phrasing of `key`, never the one said last time for this key and language.
export function phrase(lang, key, rng = Math.random, x) {
  return fill(rotator.pick(`${lang}:${key}`, PHRASES[lang][key], rng), x);
}
export const phrasings = (lang, key) => PHRASES[lang][key];

// ---- farm scenes, told in clips ----------------------------------------------------------------------------
// A frame is the lead before a number and the tail after its noun; they are paired so the sentence stays whole.
const FEED_FRAMES = {
  en: {
    bunny: [
      ['The bunny is hungry. Please give', 'Count with me, then tap the bunny.'],
      ['Hop hop! The bunny wants a snack. Please bring', 'Count them one by one, then tap the bunny.'],
      ['The bunny is waiting politely. Please give', 'Count out loud with me, then tap the bunny.'],
    ],
    fairy: [
      ['The little fairy needs some magic. Please give', 'Count with me, then tap the fairy.'],
      ['A fairy is waiting by the flowers. Please bring', 'Count them one by one, then tap the fairy.'],
      ['The fairy has a wish. Please give', 'Count out loud with me, then tap the fairy.'],
    ],
  },
  hi: {
    bunny: [
      ['खरगोश को भूख लगी है। कृपया', 'दो। मेरे साथ गिनो, फिर खरगोश को छुओ।'],
      ['फुदक-फुदक! खरगोश को कुछ खाना है। कृपया', 'दो। एक-एक करके गिनो, फिर खरगोश को छुओ।'],
      ['खरगोश आराम से इंतज़ार कर रहा है। कृपया', 'दो। ज़ोर से गिनो, फिर खरगोश को छुओ।'],
    ],
    fairy: [
      ['नन्ही परी को थोड़ा जादू चाहिए। कृपया', 'दो। मेरे साथ गिनो, फिर परी को छुओ।'],
      ['एक परी फूलों के पास इंतज़ार कर रही है। कृपया', 'दो। एक-एक करके गिनो, फिर परी को छुओ।'],
      ['परी की एक इच्छा है। कृपया', 'दो। ज़ोर से गिनो, फिर परी को छुओ।'],
    ],
  },
};

const nounOf = (scene, lang, n) => scene[lang][n === 1 ? 'one' : 'many'];
const part = (text, lang) => ({ text, lang });

// "The bunny is hungry. Please give" | "three" | "apples" | "Count with me, then tap the bunny."
export function feedSay(lang, scene, n, rng = Math.random) {
  const [lead, tail] = rotator.pick(`feed:${lang}:${scene.taker}`, FEED_FRAMES[lang][scene.taker], rng);
  return [part(lead, lang), part(numberWord(n, lang), lang), part(nounOf(scene, lang, n), lang), part(tail, lang)];
}
export const feedFrames = (lang, taker) => FEED_FRAMES[lang][taker];

// "three" | "apples" | "Thank you, that is just right!"
export function thanksSay(lang, scene, n, rng = Math.random) {
  return [part(numberWord(n, lang), lang), part(nounOf(scene, lang, n), lang), part(phrase(lang, 'thanks', rng), lang)];
}

// What a scene says about a count: where they are, how many more come, how many fly away.
export function sceneLine(lang, kind, scene, n) {
  const many = n !== 1;
  if (lang === 'en') {
    const noun = nounOf(scene, 'en', n);
    if (kind === 'here') return `${noun} ${scene.en.here[many ? 1 : 0]}.`;
    if (kind === 'join') return `more ${noun} ${many ? 'appear' : 'appears'}.`;
    return `${noun} ${many ? 'fly' : 'flies'} away.`;
  }
  const h = scene.hi;
  const noun = nounOf(scene, 'hi', n);
  if (kind === 'here') return `${noun} ${h.here[many ? 1 : 0]}।`;
  // Completed ('came', 'flew away'): the number was just spoken, so the sentence tells what happened.
  const verb = h.f ? (many ? 'गईं' : 'गई') : (many ? 'गए' : 'गया');
  return kind === 'join' ? `और ${noun} आ ${verb}।` : `${noun} उड़ ${verb}।`;
}
export const sceneSay = (lang, kind, scene, n) => [part(numberWord(n, lang), lang), part(sceneLine(lang, kind, scene, n), lang)];

// The scene a prompt of this kind plays in, never the one it played in last time.
export const pickScene = (kind, pool, rng = Math.random) => rotator.pick(`scene:${kind}`, pool, rng);

export { TAKERS };

// The picture word for a letter this time; not the one used for it last time. x has none, so "box" says its sound.
export const pictureWord = (letter, rng = Math.random) => (PICTURE_WORDS[letter]
  ? rotator.pick(`word:${letter}`, PICTURE_WORDS[letter], rng)
  : { word: 'box', icon: null });
