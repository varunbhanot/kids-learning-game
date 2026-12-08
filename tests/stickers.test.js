import { describe, it, expect } from 'vitest';
import { STICKER_SETS, STICKERS, stickerName, stickerOptions } from '../src/data/stickers.js';
import { fixedLines } from '../src/audio/lines.js';

// Intent: approved plan kilg-plan-soft-look-and-stickers, Part 2 - 96 stickers in six sets, the picker offers ones she lacks,
// her old save carries over, Mithu names each sticker in English and Hindi through lines.js.
const OLD16 = ['🦄', '🧚', '🌈', '⭐', '🦋', '🌸', '🏰', '👑', '🌙', '🍄', '🫧', '🪄', '🐇', '🌷', '🍭', '✨'];

describe('sticker set', () => {
  it('is six sets of 16, 96 different pictures, the first 16 being the original ones in order', () => {
    expect(STICKER_SETS).toHaveLength(6);
    STICKER_SETS.forEach(([, list]) => expect(list).toHaveLength(16));
    expect(STICKERS).toHaveLength(96);
    expect(new Set(STICKERS).size).toBe(96);
    expect(STICKERS.slice(0, 16)).toEqual(OLD16);
  });
  it('has an English and a Hindi name for each, the Hindi in Devanagari', () => {
    for (const s of STICKERS) {
      expect(stickerName(s, 'en')).toMatch(/^[a-z][a-z -]*$/);
      expect(stickerName(s, 'hi')).toMatch(/[ऀ-ॿ]/);
    }
    expect(stickerName('🦄', 'en')).toBe('unicorn');
    expect(stickerName('🦄', 'hi')).toBe('यूनिकॉर्न');
  });
  it('puts every name into the lines the clip maker sends', () => {
    const lines = fixedLines();
    for (const lang of ['en', 'hi']) {
      const have = new Set(lines.filter((l) => l.lang === lang).map((l) => l.text));
      for (const s of STICKERS) expect(have.has(stickerName(s, lang))).toBe(true);
    }
  });
});

describe('stickerOptions', () => {
  it('offers three stickers she does not have yet', () => {
    const owned = STICKERS.slice(0, 90);
    for (let i = 0; i < 20; i++) {
      const got = stickerOptions(owned);
      expect(got).toHaveLength(3);
      expect(new Set(got).size).toBe(3);
      got.forEach((s) => expect(owned).not.toContain(s));
    }
  });
  it('fills up with owned ones when fewer than three are left, and still offers three once she has all 96', () => {
    const nearly = stickerOptions(STICKERS.slice(0, 95));
    expect(nearly[0]).toBe(STICKERS[95]);
    expect(new Set(nearly).size).toBe(3);
    expect(new Set(stickerOptions([...STICKERS, ...STICKERS])).size).toBe(3);
  });
  it('treats a save with repeats (the old picker could repeat) as owning those pictures', () => {
    const got = stickerOptions(['🦄', '🦄', '🦄', '🧚']);
    expect(got).not.toContain('🦄');
    expect(got).not.toContain('🧚');
  });
});
