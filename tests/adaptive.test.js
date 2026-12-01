import { describe, it, expect } from 'vitest';
import {
  createSubject, pickNext, recordPrompt, choicesFor, stepOf,
  MEETING, GETTING_IT, STEADY, START_COUNT, steadyCount,
} from '../src/engine/adaptive.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';

// Deterministic rng so a failure can be replayed.
function lcg(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const make = () => createSubject(JOLLY_ORDER);

describe('adaptive engine (approved plan: meeting, getting it, steady)', () => {
  it('starts with the first three Jolly Phonics sounds', () => {
    expect(make().introduced).toEqual(['s', 'a', 't']);
    expect(START_COUNT).toBe(3);
  });

  it('a first-try right answer moves an item up one step and a miss moves it back one step', () => {
    const s = make();
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    expect(stepOf(s, 's')).toBe(GETTING_IT);
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    expect(stepOf(s, 's')).toBe(STEADY);
    recordPrompt(s, 's', 1, JOLLY_ORDER);
    expect(stepOf(s, 's')).toBe(GETTING_IT);
    recordPrompt(s, 'a', 2, JOLLY_ORDER);
    expect(stepOf(s, 'a')).toBe(MEETING);
  });

  it('draws 7 of every 10 prompts from items she already knows', () => {
    const s = make();
    for (const id of ['s', 'a', 't']) recordPrompt(s, id, 0, JOLLY_ORDER);
    // s, a, t are familiar; add a fourth item that is still new by hand.
    s.introduced.push('i');
    s.items.i = { step: MEETING, seen: 0, right: 0, missed: 0 };
    s.cycle = [];
    const rng = lcg();
    const picks = Array.from({ length: 10 }, () => pickNext(s, rng).id);
    expect(picks.filter((id) => id !== 'i').length).toBeGreaterThanOrEqual(7);
    // the other three slots must be the newer item when it exists
    expect(picks.filter((id) => id === 'i').length).toBeLessThanOrEqual(3);
  });

  it('introduces the next sound only when 4 of 5 current ones are steady', () => {
    const s = make();
    // all three current sounds steady: with fewer than four in play, all must be steady
    for (const id of ['s', 'a']) { recordPrompt(s, id, 0, JOLLY_ORDER); recordPrompt(s, id, 0, JOLLY_ORDER); }
    expect(s.introduced).toHaveLength(3);
    recordPrompt(s, 't', 0, JOLLY_ORDER);
    const joined = recordPrompt(s, 't', 0, JOLLY_ORDER);
    expect(joined).toBe('i');
    expect(s.introduced).toEqual(['s', 'a', 't', 'i']);
    // four in play, three steady: nothing joins
    expect(steadyCount(s)).toBe(3);
    expect(recordPrompt(s, 'i', 0, JOLLY_ORDER)).toBeNull();
    // fourth steady: next joins
    expect(recordPrompt(s, 'i', 0, JOLLY_ORDER)).toBe('p');
  });

  it('after two misses in a row the next prompt is an easy one: her steadiest item', () => {
    const s = make();
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    recordPrompt(s, 'a', 2, JOLLY_ORDER);
    const next = pickNext(s, lcg());
    expect(next.easy).toBe(true);
    expect(next.id).toBe('s');
  });

  it('choices contain the answer once, are distinct and come from introduced items', () => {
    const s = make();
    for (let i = 0; i < 40; i++) {
      const c = choicesFor(s, 'a', 3, lcg(i + 1));
      expect(c).toHaveLength(3);
      expect(new Set(c).size).toBe(3);
      expect(c).toContain('a');
      c.forEach((id) => expect(s.introduced).toContain(id));
    }
  });
});
