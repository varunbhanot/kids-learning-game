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
