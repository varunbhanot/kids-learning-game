import { describe, it, expect } from 'vitest';
import { guidePoints, isTraced, coverage, arrowIndex } from '../src/activities/trace.js';

describe('tracing (approved plan: finger tracing with generous tolerance)', () => {
  it('an independently drawn l and o are accepted', () => {
    const line = Array.from({ length: 30 }, (_, i) => [0.5, 0.1 + (i / 29) * 0.78]);
    const ring = Array.from({ length: 60 }, (_, i) => [0.5 + 0.26 * Math.cos((i / 60) * 6.283), 0.62 + 0.26 * Math.sin((i / 60) * 6.283)]);
    expect(isTraced('l', line)).toBe(true);
    expect(isTraced('o', ring)).toBe(true);
  });
  it('a slightly wobbly path still counts', () => {
    const wobbly = guidePoints('o').map(([x, y]) => [x + 0.06, y - 0.05]);
    expect(isTraced('o', wobbly)).toBe(true);
  });
  it('only the top half of an l is not a finished letter', () => {
    const topHalf = Array.from({ length: 20 }, (_, i) => [0.5, 0.1 + (i / 19) * 0.39]);
    expect(coverage('l', topHalf)).toBeLessThan(0.8);
    expect(isTraced('l', topHalf)).toBe(false);
  });
  it('a dot or a stray line in the corner is not a letter', () => {
    expect(isTraced('o', [[0.5, 0.62]])).toBe(false);
    expect(coverage('l', [[0.05, 0.05], [0.1, 0.9]])).toBeLessThan(0.2);
  });
  // Review f20: a first frame stamped before `born` gave a negative index and froze the painter.
  it('the travelling arrow stays on the stroke when the first frame is stamped before the start', () => {
    expect(arrowIndex(-16, 40)).toBe(0);
    expect(arrowIndex(0, 40)).toBe(0);
    expect(arrowIndex(600, 40)).toBe(20);
    expect(arrowIndex(1199, 40)).toBe(39);
    expect(arrowIndex(1250, 40)).toBe(1);
  });
});
