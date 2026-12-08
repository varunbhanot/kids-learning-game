import { describe, it, expect } from 'vitest';
import { spotRow, SPOT_CLEAR, SPOT_GAP } from '../src/ui/spotrow.js';

// Intent: approved plan kilg-plan-soft-look-and-stickers, Part 1 - the play-spot row holds 3 to 7 buttons:
// one row when they fit, else two rows (4 above 3 at most), one row of 72 px buttons on screens 400 px tall or less,
// and always clear of the corner buttons.
const span = (n, size, gap) => n * size + (n - 1) * gap;

describe('play-spot row', () => {
  it('puts 3 buttons in one row of 140 px on a tablet', () => {
    expect(spotRow(3, 1180, 820)).toMatchObject({ rows: 1, top: 3, size: 140, compact: false });
  });

  it('narrows 7 buttons to 120 px and keeps them in one row at 1180 wide, 72 px clear of each side', () => {
    const r = spotRow(7, 1180, 820);
    expect(r).toMatchObject({ rows: 1, size: 120 });
    expect(span(7, r.size, r.gap)).toBeLessThanOrEqual(1180 - 2 * SPOT_CLEAR);
  });

  it('puts 7 buttons in two rows, 4 above 3, at 820 wide', () => {
    expect(spotRow(7, 820, 1180)).toMatchObject({ rows: 2, top: 4, size: 120, gap: SPOT_GAP });
  });

  it('never makes more than two rows, from 3 to 7 buttons at any tablet width', () => {
    for (const w of [600, 820, 1024, 1180, 1366]) {
      for (let n = 3; n <= 7; n++) {
        const r = spotRow(n, w, 900);
        expect(r.rows, `${n} buttons at ${w}`).toBeLessThanOrEqual(2);
        if (r.rows === 2) expect(r.top, `${n} buttons at ${w}`).toBeLessThanOrEqual(4);
        expect(r.size).toBeGreaterThanOrEqual(72);
      }
    }
  });

  it('on a screen 400 px tall or less, 3 to 7 buttons are one row of 72 px', () => {
    for (let n = 3; n <= 7; n++) expect(spotRow(n, 640, 360)).toMatchObject({ rows: 1, top: n, size: 72, compact: true });
    expect(spotRow(7, 1024, 400).rows).toBe(1);
  });

  it('lifts a row of 7 above the grown-up button at 640 x 360, where it would run beside it, and not a row of 3', () => {
    expect(spotRow(7, 640, 360).raised).toBe(true);
    expect(spotRow(3, 640, 360).raised).toBe(false);
  });
});
