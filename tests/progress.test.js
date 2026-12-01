import { describe, it, expect } from 'vitest';
import { loadProgress, saveProgress, freshProgress, subjectOf, countPrompt, STICKER_EVERY } from '../src/engine/progress.js';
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
  });
  it('corrupt or missing saves load as fresh progress', () => {
    const store = memory();
    store.setItem('mithu.progress.v1', '{not json');
    expect(loadProgress(store)).toEqual(freshProgress());
    store.setItem('mithu.progress.v1', JSON.stringify({ version: 99 }));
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
