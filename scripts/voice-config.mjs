import { MAX_CLIP_SECONDS } from '../src/audio/lines.js';
// Which Sarvam voice makes Mithu's clips. Changing a speaker or the model remakes every clip,
// because the clip file names are derived from both.
export const MODEL = 'bulbul:v4-flash';
export const LANGUAGE_CODE = { en: 'en-IN', hi: 'hi-IN' };
// Chosen from the audition; null until the grown-up has picked one.
export const SPEAKERS = { hi: 'roopa_hi_companion', en: 'roopa_en_conversational' };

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
// 37-character line. The limit is 4 s plus 0.3 s a character, never past the seconds the game waits for a clip
// (normal Hindi reads about 0.17 s a character), so the game would stop waiting for a clip over it.
export const maxClipBytes = (text) => Math.round(16000 * Math.min(MAX_CLIP_SECONDS, 4 + 0.3 * text.length));
