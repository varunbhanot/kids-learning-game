import { describe, it, expect } from 'vitest';
import { createSubject, recordPrompt, STEADY, BOX_KNOWN } from '../src/engine/adaptive.js';
import { subjectView, spotView } from '../src/engine/overview.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';

// Source: KILG-40 Part 1: the grown-up corner lists Known, Learning, Next up and Often mixed up, in words.
describe('grown-up view of a subject', () => {
  const played = () => {
    const s = createSubject(JOLLY_ORDER);
    Object.assign(s.items.s, { step: STEADY, box: BOX_KNOWN, due: 99 });
    Object.assign(s.items.a, { step: STEADY, box: 1, due: 5 });
    return s;
  };

  it('separates known from learning and names what comes next', () => {
    expect(subjectView(played(), JOLLY_ORDER)).toMatchObject({ played: true, known: ['s'], learning: ['a', 't'], next: ['i', 'p', 'n', 'c'] });
  });

  it('lists a pair she mixes up once, after at least two slips', () => {
    const s = played();
    recordPrompt(s, 'a', 1, JOLLY_ORDER, { day: 3, wrong: ['t'] });
    expect(subjectView(s, JOLLY_ORDER).mixed).toEqual([]);
    recordPrompt(s, 't', 1, JOLLY_ORDER, { day: 3, wrong: ['a'] });
    expect(subjectView(s, JOLLY_ORDER).mixed).toEqual(['a and t']);
  });

  it('a subject nobody played yet is not played and lists the items she will start with', () => {
    expect(subjectView(undefined, JOLLY_ORDER)).toMatchObject({ played: false, known: [], learning: [], next: ['s', 'a', 't', 'i'] });
  });

  it('a play spot with two subjects names which line belongs to which', () => {
    const v = spotView([{ label: 'sounds', sub: played(), order: JOLLY_ORDER }, { label: 'blend words', sub: undefined, order: [] }]);
    expect(v.known).toBe('sounds: s');
    expect(v.played).toBe(true);
  });
});
