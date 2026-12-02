// Which Sarvam voice makes Mithu's clips. Changing a speaker or the model remakes every clip,
// because the clip file names are derived from both.
export const MODEL = 'bulbul:v4-flash';
export const LANGUAGE_CODE = { en: 'en-IN', hi: 'hi-IN' };
// Chosen from the audition; null until the grown-up has picked one.
export const SPEAKERS = null;

// One persona per candidate: its Hindi and English speaker ids (the page lists a style per voice).
export const AUDITION = {
  shalini: { hi: 'shalini_hi_companion', en: 'shalini_en_companion' },
  roopa: { hi: 'roopa_hi_companion', en: 'roopa_en_conversational' },
  ritu: { hi: 'ritu_hi_kids', en: 'ritu_en_edtech' },
  simran: { hi: 'simran_hi_narration', en: 'simran_en_narration' },
};
export const AUDITION_LINES = [
  { id: 'en-hello', lang: 'en', text: 'Hello! I am Mithu. Where shall we play?' },
  { id: 'hi-hello', lang: 'hi', text: 'नमस्ते! मैं मिठू हूँ। चलो कहाँ खेलें?' },
  { id: 'sss', lang: 'en', text: 'sss, as in sun' },
];

// Clips are 128 kbps mono (16,000 bytes a second). Sarvam once returned a 63 s clip, mostly silence, for a
// 37-character line, and the game would wait out such a clip; four seconds plus 0.3 s a character
// is well above any normal reading of a line and far below a runaway.
export const maxClipBytes = (text) => Math.round(16000 * (4 + 0.3 * text.length));
