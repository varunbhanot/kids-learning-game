import { describe, it, expect } from 'vitest';
import { JOLLY_ORDER, ABC_ORDER, FIRST_SOUND_WORDS, BLEND_WORDS, STROKES } from '../src/data/phonics.js';

describe('phonics data (approved plan: Jolly Phonics order, A-Z as a setting)', () => {
  it('Jolly order starts s a t i p n and covers every letter once', () => {
    expect(JOLLY_ORDER.slice(0, 6)).toEqual(['s', 'a', 't', 'i', 'p', 'n']);
    expect([...JOLLY_ORDER].sort()).toEqual(ABC_ORDER);
  });
  it('every letter but x has a picture word starting with that letter', () => {
    for (const l of ABC_ORDER.filter((l) => l !== 'x')) {
      expect(FIRST_SOUND_WORDS[l]?.word[0]).toBe(l);
      expect(FIRST_SOUND_WORDS[l].icon).toBeTruthy();
    }
    expect(FIRST_SOUND_WORDS.x).toBeUndefined();
  });
  it('blend words are three letters long and unique', () => {
    expect(new Set(BLEND_WORDS.map((w) => w.word)).size).toBe(BLEND_WORDS.length);
    BLEND_WORDS.forEach((w) => expect(w.word).toHaveLength(3));
  });
  it('every letter has stroke guides inside the unit box', () => {
    for (const l of ABC_ORDER) {
      expect(STROKES[l]?.length).toBeGreaterThan(0);
      for (const stroke of STROKES[l]) for (const [x, y] of stroke) {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1);
      }
    }
  });
});
