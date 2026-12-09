import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadProgress, migrateV1, clearProgress, saveProgress, freshProgress, subjectOf, countPrompt, STICKER_EVERY, addPlayTime, minutesPlayed } from '../src/engine/progress.js';
import { recordPrompt } from '../src/engine/adaptive.js';
import { createRound, tap } from '../src/engine/round.js';
import { createWindDown, markPlaying, checkAtRoundEnd } from '../src/engine/winddown.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

describe('progress store (approved plan: progress survives a reload on the device)', () => {
  it('round-trips subjects and stickers', () => {
    const store = memory();
    const p = freshProgress();
    const s = subjectOf(p, 'phonics', JOLLY_ORDER);
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    p.stickers.push('🦄');
    saveProgress(p, store);
    const back = loadProgress(store);
    expect(back.stickers).toEqual(['🦄']);
    expect(back.subjects.phonics.items.s.step).toBe(1);
    expect(back.version).toBe(2);
  });
  it('corrupt or missing saves load as fresh progress', () => {
    const store = memory();
    store.setItem('mithu.progress.v2', '{not json');
    expect(loadProgress(store)).toEqual(freshProgress());
    store.setItem('mithu.progress.v2', JSON.stringify({ version: 99 }));
    expect(loadProgress(store)).toEqual(freshProgress());
  });
  it('a sticker comes every 5 prompts whatever the answers were', () => {
    const p = freshProgress();
    const results = Array.from({ length: 10 }, () => countPrompt(p));
    expect(results.map((r, i) => (r ? i + 1 : 0)).filter(Boolean)).toEqual([STICKER_EVERY, STICKER_EVERY * 2]);
  });
});

describe('round (approved plan: wiggle after a miss, glow after 2)', () => {
  it('a miss never ends the round; the second miss glows the answer', () => {
    const r = createRound('s', ['s', 'a', 't']);
    expect(tap(r, 'a')).toEqual({ result: 'miss', misses: 1, glow: false });
    expect(tap(r, 't')).toEqual({ result: 'miss', misses: 2, glow: true });
    expect(tap(r, 's')).toEqual({ result: 'right', misses: 2 });
    expect(tap(r, 'a').result).toBe('ignored');
  });
});

describe('wind-down (approved plan: default 15 minutes, off setting, after the round)', () => {
  it('fires once after the set length and never when off', () => {
    let t = 0;
    const w = createWindDown(() => t);
    expect(checkAtRoundEnd(w, 15)).toBe(false);
    markPlaying(w);
    t = 14 * 60_000;
    expect(checkAtRoundEnd(w, 15)).toBe(false);
    t = 15 * 60_000;
    expect(checkAtRoundEnd(w, 0)).toBe(false);
    expect(checkAtRoundEnd(w, 15)).toBe(true);
    expect(checkAtRoundEnd(w, 15)).toBe(false);
  });
});

// Source: KILG-40 Part 1: saved progress moves from version 1 to 2 on first load without loss.
// The fixture is simulated play: the unmodified version 1 engine answered 140 sound, 70 akshar and some farm prompts, and its save was stored as is.
describe('moving a version 1 save to version 2', () => {
  const v1 = JSON.parse(readFileSync(new URL('./fixtures/simulated-v1-save.json', import.meta.url), 'utf8'));
  const day = 20_000;

  it('keeps stickers, the sticker count, every introduced list and every counter', () => {
    const store = memory();
    store.setItem('mithu.progress.v1', JSON.stringify(v1));
    const p = loadProgress(store, day);
    expect(p.version).toBe(2);
    expect(p.stickers).toEqual(v1.stickers);
    expect(p.stickers.length).toBeGreaterThan(0);
    expect(p.sinceSticker).toBe(v1.sinceSticker);
    for (const [name, sub] of Object.entries(v1.subjects)) {
      expect(p.subjects[name].introduced).toEqual(sub.introduced);
      expect(p.subjects[name].completed).toBe(sub.completed);
      for (const [id, old] of Object.entries(sub.items)) {
        const now = p.subjects[name].items[id];
        expect([now.seen, now.right, now.missed]).toEqual([old.seen, old.right, old.missed]);
      }
    }
  });

  it('turns steady into asked-next-day and due today, and getting it and meeting into new', () => {
    const p = migrateV1(v1, day);
    const all = Object.entries(v1.subjects).flatMap(([name, sub]) => Object.entries(sub.items).map(([id, old]) => [old, p.subjects[name].items[id]]));
    expect(all.filter(([old]) => old.step === 2).length).toBeGreaterThan(5);
    expect(all.filter(([old]) => old.step === 1).length).toBeGreaterThan(0);
    for (const [old, now] of all) {
      if (old.step === 2) expect(now).toMatchObject({ step: 2, box: 1, due: day, daysRight: 2 });
      else expect(now).toMatchObject({ step: 0, box: 0, daysRight: 0 });
    }
  });

  it('saves the new format, leaves the old entry in place and loads the new one next time', () => {
    const store = memory();
    store.setItem('mithu.progress.v1', JSON.stringify(v1));
    const first = loadProgress(store, day);
    expect(JSON.parse(store.getItem('mithu.progress.v2'))).toEqual(first);
    expect(JSON.parse(store.getItem('mithu.progress.v1'))).toEqual(v1);
    first.subjects.phonics.items.s.box = 3;
    saveProgress(first, store);
    expect(loadProgress(store, day + 5).subjects.phonics.items.s.box).toBe(3);
  });

  it('a corrupt new entry does not bring the old one back, and reset clears both', () => {
    const store = memory();
    store.setItem('mithu.progress.v1', JSON.stringify(v1));
    store.setItem('mithu.progress.v2', '{oops');
    expect(loadProgress(store, day)).toEqual(freshProgress());
    clearProgress(store);
    expect(store.getItem('mithu.progress.v1')).toBeNull();
    expect(store.getItem('mithu.progress.v2')).toBeNull();
  });
});

// Intent: approved plan KILG-47, island-frame: minutes played per spot for the learning map, kept two weeks, and an
// older save loads with an empty record.
describe('play time per spot', () => {
  const DAY = 20_600;
  it('adds seconds to the spot and day, and a long gap between ticks adds at most 5 seconds', () => {
    const p = freshProgress();
    addPlayTime(p, 'garden', 2, DAY);
    addPlayTime(p, 'garden', 3600, DAY);
    expect(p.played[DAY].garden).toBe(7);
  });
  it('counts whole minutes over the last 7 days only, and drops days older than two weeks', () => {
    const p = freshProgress();
    for (let i = 0; i < 24; i++) addPlayTime(p, 'pond', 5, DAY); // 120 s
    for (let i = 0; i < 12; i++) addPlayTime(p, 'pond', 5, DAY - 6); // 60 s, still in the week
    addPlayTime(p, 'pond', 5, DAY - 7);
    expect(minutesPlayed(p, 'pond', DAY, 7)).toBe(3);
    addPlayTime(p, 'pond', 5, DAY + 20);
    expect(Object.keys(p.played).map(Number)).toEqual([DAY + 20]);
  });
  it('is saved with progress, and an older save without it loads with none', () => {
    const store = memory();
    const p = freshProgress();
    addPlayTime(p, 'farm', 4, DAY);
    saveProgress(p, store);
    expect(loadProgress(store).played[DAY].farm).toBe(4);
    const { played, ...old } = p;
    store.setItem('mithu.progress.v2', JSON.stringify(old));
    expect(loadProgress(store).played).toEqual({});
  });
});
