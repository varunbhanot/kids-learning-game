import { describe, it, expect } from 'vitest';
import {
  createSubject, pickNext, recordPrompt, choicesFor, stepOf,
  MEETING, GETTING_IT, STEADY, START_COUNT, steadyCount, dayNumber, daysRightCount, knownCount, beginSession,
  BOX_KNOWN, KNOWN_GAP, MAX_DUE_PER_SESSION, newItem,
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

  it('a first-try right answer moves an item up one step and a miss moves a not-yet-steady item back one step', () => {
    const s = make();
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    expect(stepOf(s, 's')).toBe(GETTING_IT);
    recordPrompt(s, 's', 0, JOLLY_ORDER);
    expect(stepOf(s, 's')).toBe(STEADY);
    recordPrompt(s, 'a', 0, JOLLY_ORDER);
    expect(stepOf(s, 'a')).toBe(GETTING_IT);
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
    expect(picks.filter((id) => id !== 'i')).toHaveLength(7);
    expect(picks.filter((id) => id === 'i')).toHaveLength(3);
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

// Source: KILG-40 Part 1 (mastery-spacing): known means right answers on several days.
const gotIt = (s, id, day) => { recordPrompt(s, id, 0, JOLLY_ORDER, { day }); recordPrompt(s, id, 0, JOLLY_ORDER, { day }); };
const boxOf = (s, id) => s.items[id].box;

describe('mastery by days (approved plan: got it today, next day, in 3 days, in a week, known)', () => {
  it('two first-try rights in one session make an item got it today and due tomorrow, not known', () => {
    const s = make();
    gotIt(s, 's', 100);
    expect(boxOf(s, 's')).toBe(1);
    expect(s.items.s.due).toBe(101);
    expect(knownCount(s)).toBe(0);
  });

  it('is known only after right answers on days 0, 1, 4 and 11', () => {
    const s = make();
    gotIt(s, 's', 100);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 101 });
    expect([boxOf(s, 's'), s.items.s.due]).toEqual([2, 104]);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 104 });
    expect([boxOf(s, 's'), s.items.s.due]).toEqual([3, 111]);
    expect(knownCount(s)).toBe(0);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 111 });
    expect(boxOf(s, 's')).toBe(BOX_KNOWN);
    expect(s.items.s.due).toBe(111 + KNOWN_GAP);
    expect(knownCount(s)).toBe(1);
    expect(s.items.s.daysRight).toBe(4);
  });

  it('ten right answers on one day never make an item known', () => {
    const s = make();
    gotIt(s, 's', 100);
    for (let i = 0; i < 10; i++) recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 100 });
    expect(boxOf(s, 's')).toBe(1);
    expect(s.items.s.daysRight).toBe(1);
  });

  it('a right answer before the item is due does not move it up', () => {
    const s = make();
    gotIt(s, 's', 100);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 100 });
    expect([boxOf(s, 's'), s.items.s.due]).toEqual([1, 101]);
  });

  it('a miss moves a boxed item down one box, never below got it today', () => {
    const s = make();
    gotIt(s, 's', 100);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 101 });
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 104 });
    expect(boxOf(s, 's')).toBe(3);
    recordPrompt(s, 's', 1, JOLLY_ORDER, { day: 111 });
    expect([boxOf(s, 's'), s.items.s.due]).toEqual([2, 114]);
    recordPrompt(s, 's', 1, JOLLY_ORDER, { day: 112 });
    recordPrompt(s, 's', 1, JOLLY_ORDER, { day: 113 });
    expect(boxOf(s, 's')).toBe(1);
    expect(stepOf(s, 's')).toBe(STEADY);
  });

  it('days come from the local calendar date', () => {
    expect(dayNumber(new Date(2026, 11, 8, 0, 5))).toBe(dayNumber(new Date(2026, 11, 8, 23, 55)));
    expect(dayNumber(new Date(2026, 11, 9, 0, 5)) - dayNumber(new Date(2026, 11, 8, 23, 55))).toBe(1);
  });

  it('a gate counts items right on two different days, not two lucky taps on one', () => {
    const s = make();
    gotIt(s, 's', 100);
    expect(daysRightCount(s, 2)).toBe(0);
    recordPrompt(s, 's', 0, JOLLY_ORDER, { day: 101 });
    expect(daysRightCount(s, 2)).toBe(1);
  });
});

// Source: KILG-40 Part 1: due items first, at most 20 a session; a known item not due at most once a session.
describe('what gets asked (approved plan: due first, capped, known only when nothing else is due)', () => {
  const manyDue = (n, day) => {
    const order = Array.from({ length: n + 3 }, (_, i) => `w${i}`);
    const s = createSubject(order);
    for (const id of order) {
      if (!s.items[id]) { s.introduced.push(id); s.items[id] = newItem(); }
      Object.assign(s.items[id], { step: STEADY, box: 2, due: day });
    }
    return s;
  };
  const asked = (s, n, day, rng) => Array.from({ length: n }, () => pickNext(s, rng, day).id);

  it('asks at most 20 different due items in one session; the rest wait', () => {
    beginSession();
    const s = manyDue(25, 500);
    expect(new Set(asked(s, 300, 500, lcg(3))).size).toBe(MAX_DUE_PER_SESSION);
  });

  it('asks a known item that is not due at most once in a session, and never stalls once none are left', () => {
    for (let seed = 1; seed <= 20; seed++) {
      beginSession();
      const s = make();
      for (const id of s.introduced) Object.assign(s.items[id], { step: STEADY, box: BOX_KNOWN, due: 600 });
      expect(new Set(asked(s, 3, 500, lcg(1_000_003 * seed))).size).toBe(3);
      const more = asked(s, 20, 500, lcg(1_000_003 * seed + 1));
      expect(more.every((id) => s.introduced.includes(id))).toBe(true);
    }
  });

  it('asks items due today before items that are not due', () => {
    beginSession();
    const s = make();
    for (const id of s.introduced) Object.assign(s.items[id], { step: STEADY, box: 1, due: 501 });
    s.items.a.due = 500;
    s.cycle = Array(7).fill('familiar');
    expect(asked(s, 7, 500, lcg(2))).toEqual(Array(7).fill('a'));
  });

  it('offers the card she mixes an answer up with, only from the asked-in-a-week box on', () => {
    const s = make();
    for (const id of ['s', 'a', 't']) Object.assign(s.items[id], { step: STEADY, box: 3, due: 9 });
    s.introduced.push('i', 'p'); s.items.i = newItem(); s.items.p = newItem();
    recordPrompt(s, 't', 1, JOLLY_ORDER, { day: 9, wrong: ['p'] });
    expect(s.items.t.confused).toEqual({ p: 1 });
    s.items.t.box = 3;
    for (let i = 0; i < 30; i++) expect(choicesFor(s, 't', 3, lcg(i + 1))).toContain('p');
    s.items.t.box = 2;
    expect(Array.from({ length: 30 }, (_, i) => choicesFor(s, 't', 3, lcg(i + 1))).some((c) => !c.includes('p'))).toBe(true);
  });

  // Source: review of KILG-41, settled by the plan's "the rest wait a day": a tablet left open across days or woken keeps no old caps.
  it('starts a new session on a new day, so items beyond the first 20 due are asked then', () => {
    beginSession();
    const s = manyDue(25, 500);
    const day1 = new Set(asked(s, 300, 500, lcg(3)));
    s.items = Object.fromEntries(Object.entries(s.items).map(([k, v]) => [k, { ...v, due: 501 }]));
    const day2 = new Set(asked(s, 300, 501, lcg(4)));
    expect(day2.size).toBe(MAX_DUE_PER_SESSION);
    expect(new Set([...day1, ...day2]).size).toBeGreaterThan(MAX_DUE_PER_SESSION);
  });

  it('a new session lifts the cap on due items', () => {
    beginSession();
    const s = manyDue(25, 500);
    const first = new Set(asked(s, 300, 500, lcg(3)));
    beginSession();
    const second = asked(s, 300, 500, lcg(8));
    expect(first.size).toBe(MAX_DUE_PER_SESSION);
    expect(second.some((id) => !first.has(id))).toBe(true);
  });

  // Source: review of KILG-41: after two misses the easy prompt draws from every steady item, as before, not only the highest box.
  it('after two misses the easy prompt draws from all steady items, and a known or 3-day item already asked this session is left out', () => {
    beginSession();
    const s = make();
    Object.assign(s.items.s, { step: STEADY, box: BOX_KNOWN, due: 900 });
    Object.assign(s.items.a, { step: STEADY, box: 1, due: 900 });
    Object.assign(s.items.t, { step: STEADY, box: 2, due: 900 });
    s.missStreak = 2;
    const fromFreshSession = Array.from({ length: 60 }, (_, i) => { beginSession(); s.lastId = null; return pickNext(s, lcg(1_000_003 * (i + 1)), 500).id; });
    expect(new Set(fromFreshSession)).toEqual(new Set(['s', 'a', 't']));
    // once s (known) and t (3-day box), both not due, have each been asked this session, only a is left to ask
    beginSession();
    const asked = new Set();
    for (let i = 0; i < 400 && !(asked.has('s') && asked.has('t')); i++) { s.lastId = null; asked.add(pickNext(s, lcg(1_000_003 * (i + 7)), 500).id); }
    expect(asked.has('s') && asked.has('t')).toBe(true);
    const later = Array.from({ length: 60 }, (_, i) => { s.lastId = null; return pickNext(s, lcg(1_000_003 * (i + 100)), 500).id; });
    expect(new Set(later)).toEqual(new Set(['a']));
  });

  // Source: review of KILG-41: only cards that are items of the subject count as mix-ups.
  it('records a wrong tap as a mix-up only when it is an item of the same subject', () => {
    const s = make();
    recordPrompt(s, 's', 2, JOLLY_ORDER, { day: 3, wrong: ['a', 'left', '🔵'] });
    expect(s.items.s.confused).toEqual({ a: 1 });
  });

  // Source: the captain's choice on the review of KILG-41 (card-f9e24ae8): items in the 3-day and week boxes wait for their day.
  it('keeps asking a got-it-today item while 3-day and week items wait for their day', () => {
    for (let seed = 1; seed <= 20; seed++) {
      beginSession();
      const s = make();
      Object.assign(s.items.s, { step: STEADY, box: 1, due: 600 });
      Object.assign(s.items.a, { step: STEADY, box: 2, due: 600 });
      Object.assign(s.items.t, { step: STEADY, box: 3, due: 600 });
      s.cycle = Array(7).fill('familiar');
      expect(asked(s, 7, 500, lcg(1_000_003 * seed))).toEqual(Array(7).fill('s'));
    }
  });

  it('asks 3-day and week items that are not due at most once a session, when nothing else is left', () => {
    for (let seed = 1; seed <= 20; seed++) {
      beginSession();
      const s = make();
      Object.assign(s.items.s, { step: STEADY, box: 2, due: 600 });
      Object.assign(s.items.a, { step: STEADY, box: 3, due: 600 });
      Object.assign(s.items.t, { step: STEADY, box: BOX_KNOWN, due: 600 });
      s.cycle = Array(3).fill('familiar');
      expect(new Set(asked(s, 3, 500, lcg(1_000_003 * seed))).size).toBe(3);
    }
  });
});

// Intent: approved plan KILG-47, island-frame: "a red and green mix-up that lasts 3 days or more" needs the days a
// mix-up happened on, kept with the item.
describe('days a mix-up happened on', () => {
  it('keeps each day once, for the last 14, and old saves without the record still count slips', () => {
    const order = ['a', 'b'];
    const s = createSubject(order);
    for (const day of [1, 1, 2, 5]) recordPrompt(s, 'a', 1, order, { day, wrong: ['b'] });
    expect(s.items.a.confusedOn).toEqual({ b: [1, 2, 5] });
    for (let day = 10; day < 30; day++) recordPrompt(s, 'a', 1, order, { day, wrong: ['b'] });
    expect(s.items.a.confusedOn.b).toHaveLength(14);
    expect(s.items.a.confusedOn.b.at(-1)).toBe(29);
    delete s.items.b.confusedOn;
    recordPrompt(s, 'b', 1, order, { day: 30, wrong: ['a'] });
    expect(s.items.b.confusedOn).toEqual({ a: [30] });
    expect(s.items.b.confused).toEqual({ a: 1 });
  });
});
