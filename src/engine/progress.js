import { createSubject } from './adaptive.js';

const KEY = 'mithu.progress.v1';
const VERSION = 1;

// Storage can be missing or blocked (private windows); the game then plays without saving.
function safeStorage() {
  try {
    const s = globalThis.localStorage;
    s.getItem('mithu.probe');
    return s;
  } catch {
    return null;
  }
}

export function freshProgress() {
  return { version: VERSION, subjects: {}, stickers: [], sinceSticker: 0 };
}

export function loadProgress(storage = safeStorage()) {
  if (!storage) return freshProgress();
  try {
    const data = JSON.parse(storage.getItem(KEY));
    const valid =
      data && data.version === VERSION && data.subjects && typeof data.subjects === 'object' &&
      Array.isArray(data.stickers) && Number.isInteger(data.sinceSticker);
    return valid ? data : freshProgress();
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress, storage = safeStorage()) {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* a full or blocked store only costs saving */
  }
}

export function clearProgress(storage = safeStorage()) {
  try {
    storage?.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

export function subjectOf(progress, name, order) {
  const existing = progress.subjects[name];
  const known = existing && Array.isArray(existing.introduced) && existing.items;
  if (!known) progress.subjects[name] = createSubject(order);
  return progress.subjects[name];
}

export const STICKER_EVERY = 5;
// Every 5 prompts she picks a sticker, whatever she answered.
export function countPrompt(progress) {
  progress.sinceSticker += 1;
  if (progress.sinceSticker >= STICKER_EVERY) {
    progress.sinceSticker = 0;
    return true;
  }
  return false;
}
