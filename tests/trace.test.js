import { describe, it, expect } from 'vitest';
import { guidePoints, isTraced, coverage } from '../src/activities/trace.js';
import { ABC_ORDER } from '../src/data/phonics.js';

describe('tracing (approved plan: finger tracing with generous tolerance)', () => {
  it('following the guide itself traces every letter', () => {
    for (const l of ABC_ORDER) expect(isTraced(l, guidePoints(l)), l).toBe(true);
  });
  it('a slightly wobbly path still counts', () => {
    const wobbly = guidePoints('o').map(([x, y]) => [x + 0.06, y - 0.05]);
    expect(isTraced('o', wobbly)).toBe(true);
  });
  it('a dot or a stray line in the corner is not a letter', () => {
    expect(isTraced('o', [[0.5, 0.62]])).toBe(false);
    expect(coverage('l', [[0.05, 0.05], [0.1, 0.9]])).toBeLessThan(0.2);
  });
});
