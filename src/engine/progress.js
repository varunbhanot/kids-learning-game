import { createSubject, newItem, STEADY, dayNumber } from './adaptive.js';

const KEY = 'mithu.progress.v2';
const LEGACY_KEY = 'mithu.progress.v1';
const VERSION = 2;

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
  // `woke` remembers which new rungs Mithu has already announced, so each is announced once.
  // `played` is seconds in each play spot on each day ({ [dayNumber]: { [spotId]: seconds } }), kept for two weeks.
  return { version: VERSION, subjects: {}, stickers: [], sinceSticker: 0, woke: {}, played: {} };
}

const validShape = (data, version) =>
  data && data.version === version && data.subjects && typeof data.subjects === 'object' &&
  Array.isArray(data.stickers) && Number.isInteger(data.sinceSticker);

// Version 1 only knew meeting, getting it and steady, with no days. A steady item becomes "asked next day"
// and due today (box 1) with two days of credit, so no gate she has already opened closes; meeting and
// getting it become new. Counters, introduced lists, the sticker count and the stickers carry over untouched.
export function migrateV1(data, day = dayNumber()) {
  const subjects = {};
  for (const [name, sub] of Object.entries(data.subjects)) {
    const items = {};
    for (const [id, old] of Object.entries(sub.items ?? {})) {
      const item = { ...newItem(), seen: old.seen ?? 0, right: old.right ?? 0, missed: old.missed ?? 0 };
      if (old.step === STEADY) Object.assign(item, { step: STEADY, box: 1, due: day, daysRight: 2 });
      items[id] = item;
    }
    subjects[name] = { ...sub, items };
  }
  return { ...data, version: VERSION, subjects };
}

export function loadProgress(storage = safeStorage(), day = dayNumber()) {
  if (!storage) return freshProgress();
  try {
    const raw = storage.getItem(KEY);
    if (raw !== null) {
      const data = JSON.parse(raw);
      return validShape(data, VERSION) ? { woke: {}, played: {}, ...data } : freshProgress();
    }
    const legacy = JSON.parse(storage.getItem(LEGACY_KEY));
    if (!validShape(legacy, 1)) return freshProgress();
    // The version 1 entry stays where it is, so nothing is lost if the new one is ever refused.
    const moved = { woke: {}, played: {}, ...migrateV1(legacy, day) };
    saveProgress(moved, storage);
    return moved;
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
    storage?.removeItem(LEGACY_KEY);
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

const PLAYED_DAYS_KEPT = 14;
const MAX_STRETCH = 5; // seconds one tick can add: a tablet left on a screen overnight does not count as play

// Seconds spent in one play spot today. Callers tick every few seconds while a spot's screen is open.
export function addPlayTime(progress, spotId, seconds, day = dayNumber()) {
  const add = Math.min(Math.max(0, seconds), MAX_STRETCH);
  if (!add) return;
  progress.played ??= {};
  const today = (progress.played[day] ??= {});
  today[spotId] = (today[spotId] ?? 0) + add;
  for (const d of Object.keys(progress.played)) if (Number(d) <= day - PLAYED_DAYS_KEPT) delete progress.played[d];
}

// Whole minutes in one spot over the last `days` days, today included.
export function minutesPlayed(progress, spotId, day = dayNumber(), days = 7) {
  let seconds = 0;
  for (let d = day - days + 1; d <= day; d++) seconds += progress.played?.[d]?.[spotId] ?? 0;
  return Math.round(seconds / 60);
}
