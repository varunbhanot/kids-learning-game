import { describe, it, expect } from 'vitest';
import { recordPrompt, BOX_KNOWN } from '../src/engine/adaptive.js';
import { islandGrowth, PLACES } from '../src/engine/garden.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { farmOrder } from '../src/engine/numeracy.js';

// Source: KILG-40 Part 4: a bud appears when an item reaches got it today and blooms when known;
// growth never shrinks and no counts or empty spaces are shown.
const opts = { letters: JOLLY_ORDER, numberCap: 100 };
const stage = (progress) => islandGrowth(progress, opts);
// The days she is right on: 0, 1, 4 and 11 take an item up the four boxes; two answers on day 0 get it.
const answer = (sub, id, day, misses = 0) => recordPrompt(sub, id, misses, JOLLY_ORDER, { day });

describe('what the island grows from a save', () => {
  it('shows nothing before she has got anything', () => {
    const p = freshProgress();
    subjectOf(p, 'phonics', JOLLY_ORDER);
    expect(stage(p).garden.every((s) => s === 0)).toBe(true);
  });

  it('a letter is a bud once she has got it and a bloom once she knows it', () => {
    const p = freshProgress();
    const sub = subjectOf(p, 'phonics', JOLLY_ORDER);
    answer(sub, 's', 0);
    expect(stage(p).garden[0]).toBe(0); // one right answer is not yet got it
    answer(sub, 's', 0);
    expect(stage(p).garden.slice(0, 2)).toEqual([1, 0]); // s is in letter order place 0
    for (const day of [1, 4, 11]) answer(sub, 's', day);
    expect(sub.items.s.box).toBe(BOX_KNOWN);
    expect(stage(p).garden.slice(0, 2)).toEqual([2, 0]);
  });

  it('a miss that drops a box never takes the bud or bloom off the island', () => {
    const p = freshProgress();
    const sub = subjectOf(p, 'phonics', JOLLY_ORDER);
    for (const day of [0, 0, 1, 4, 11]) answer(sub, 's', day);
    answer(sub, 's', 40, 1);
    expect(sub.items.s.box).toBe(BOX_KNOWN - 1);
    expect(stage(p).garden[0]).toBe(2);
  });

  it('a save from before the island, with no growth field, still shows what its boxes say', () => {
    const p = freshProgress();
    const sub = subjectOf(p, 'phonics', JOLLY_ORDER);
    Object.assign(sub.items.s, { box: BOX_KNOWN });
    Object.assign(sub.items.a, { box: 1 });
    delete sub.items.s.grown;
    delete sub.items.a.grown;
    expect(stage(p).garden.slice(0, 3)).toEqual([2, 1, 0]);
  });

  it('aksharas grow lotuses in the pond and farm skills grow plants and animals', () => {
    const p = freshProgress();
    const ak = subjectOf(p, 'akshar', AKSHAR_ORDER);
    const feed = subjectOf(p, 'farm:feed', farmOrder('feed', 100));
    for (const day of [0, 0, 1]) recordPrompt(ak, AKSHAR_ORDER[0], 0, AKSHAR_ORDER, { day });
    for (const day of [0, 0, 1, 4, 11]) recordPrompt(feed, 1, 0, farmOrder('feed', 100), { day });
    const g = stage(p);
    expect(g.pond[0]).toBe(1);
    expect(g.farm[0]).toBe(2);
    expect(g.garden.every((s) => s === 0)).toBe(true);
  });

  it('has one place per letter and no more places than the island has room for', () => {
    const g = stage(freshProgress());
    expect(g.garden).toHaveLength(26);
    expect(g.pond).toHaveLength(PLACES.pond);
    expect(g.farm).toHaveLength(PLACES.farm);
  });

  it('is monotone: playing more never lowers any place', () => {
    const p = freshProgress();
    const sub = subjectOf(p, 'phonics', JOLLY_ORDER);
    let prev = stage(p).garden;
    const plan = [[0, 0], [1, 1], [4, 1], [11, 1], [13, 0], [30, 0]];
    for (const [day, misses] of plan) {
      for (const id of sub.introduced.slice()) answer(sub, id, day, misses);
      const now = stage(p).garden;
      now.forEach((s, i) => expect(s).toBeGreaterThanOrEqual(prev[i]));
      prev = now;
    }
  });
});
