// Intent: approved plan KILG-47, part island-frame: the grown-up corner's learning map has one row per NEP goal
// in plain words with its code, the spots that practise it, Known, Learning, Next up and Often mixed up, minutes
// played, an example for goals a screen cannot judge, and a plain note for a red and green mix-up that lasts 3 days.
import { describe, it, expect } from 'vitest';
import { learningMap, colourNote } from '../src/engine/learningmap.js';
import { SPOTS } from '../src/engine/spots.js';
import { freshProgress, subjectOf, addPlayTime, minutesPlayed } from '../src/engine/progress.js';
import { recordPrompt, createSubject } from '../src/engine/adaptive.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { farmOrder } from '../src/engine/numeracy.js';

const DAY = 20_600;

// Right answers on days 0, 0, 1, 4 and 11 after `start`: the day she gets it twice, then each box, so the item is known.
function know(sub, id, order, start) {
  for (const d of [0, 0, 1, 4, 11]) recordPrompt(sub, id, 0, order, { day: start + d });
}

// A week of her play, built with the real engine: s known, a and t being learned, one farm skill got.
function realSave() {
  const p = freshProgress();
  const ph = subjectOf(p, 'phonics', JOLLY_ORDER);
  know(ph, 's', JOLLY_ORDER, DAY - 11);
  recordPrompt(ph, 'a', 0, JOLLY_ORDER, { day: DAY });
  recordPrompt(ph, 'a', 0, JOLLY_ORDER, { day: DAY });
  const farm = subjectOf(p, 'farm:feed', farmOrder('feed', 100));
  recordPrompt(farm, 1, 0, farmOrder('feed', 100), { day: DAY });
  recordPrompt(farm, 1, 0, farmOrder('feed', 100), { day: DAY });
  addPlayTime(p, 'garden', 5, DAY - 1);
  for (let i = 0; i < 70; i++) addPlayTime(p, 'garden', 5, DAY); // about 6 minutes today
  return p;
}
const partsOf = (p) => [
  { subject: 'phonics', label: 'sounds', sub: p.subjects.phonics, order: JOLLY_ORDER, show: String },
  { subject: 'akshar', label: 'aksharas', sub: p.subjects.akshar, order: AKSHAR_ORDER, show: String },
  { subject: 'farm:feed', label: 'counting', sub: p.subjects['farm:feed'], order: farmOrder('feed', 100), show: String },
];
const row = (map, code) => map.rows.find((r) => r.code === code);

describe('learning map', () => {
  it('has one row for each of the 13 goals, in plain words with the code', () => {
    const map = learningMap({ parts: partsOf(realSave()), progress: realSave(), day: DAY });
    expect(map.rows.map((r) => `${r.code} ${r.words}`)).toEqual([
      'CG-1 Healthy, safe habits', 'CG-2 Sharp senses', 'CG-3 Fit, flexible body', 'CG-4 Feelings', 'CG-5 Helping, seva', 'CG-6 Care for nature',
      'CG-7 Observing, reasoning', 'CG-8 Maths', 'CG-9 Talking, two languages', 'CG-10 Reading Hindi', 'CG-11 Reading English', 'CG-12 Art and music', 'CG-13 Attention, curiosity',
    ]);
  });

  it('says what she knows and is learning under the goal its subject is tagged with', () => {
    const p = realSave();
    const map = learningMap({ parts: partsOf(p), progress: p, day: DAY });
    expect(row(map, 'CG-11').view).toMatchObject({ played: true, known: 's', learning: 'a t' });
    expect(row(map, 'CG-11').spots.map((s) => s.name)).toEqual(['Sound Garden']);
    expect(row(map, 'CG-8').view).toMatchObject({ played: true, learning: '1 2 3' }); // a new subject starts with its first three items;
    expect(row(map, 'CG-10').view).toMatchObject({ played: false });
  });

  it('counts the minutes she played each spot in the last 7 days, today included, and not older ones', () => {
    const p = realSave();
    for (let i = 0; i < 24; i++) addPlayTime(p, 'garden', 5, DAY - 7); // seven days back, two minutes: outside the week
    const map = learningMap({ parts: partsOf(p), progress: p, day: DAY });
    // 350 s today in the week, the two older minutes left out
    expect(row(map, 'CG-11').spots[0].minutes).toBe(6);
    expect(minutesPlayed(p, 'garden', DAY, 7)).toBe(6);
    expect(row(map, 'CG-10').spots[0]).toMatchObject({ name: 'Akshar Pond', minutes: 0 });
  });

  it('leaves goals a tap cannot judge to the grown-up with one Balvatika 3 example, and shows no spot for them', () => {
    const map = learningMap({ parts: [], progress: freshProgress(), day: DAY });
    expect(row(map, 'CG-5')).toMatchObject({ leftToYou: true, spots: [], view: null, example: { competency: 'C-5.1', words: 'cleans own plate or tiffin after eating' } });
    expect(row(map, 'CG-3').leftToYou).toBe(true);
    expect(row(map, 'CG-13').leftToYou).toBe(true);
    expect(row(map, 'CG-4')).toMatchObject({ leftToYou: false, spots: [] }); // the Story Nest is planned but not open yet
    // CG-2 is tracked on Rainbow Hill and Wonder Woods, so it has a spot and no example to leave to her
    expect(row(map, 'CG-2')).toMatchObject({ leftToYou: false, spots: [{ id: 'rainbow', name: 'Rainbow Hill', minutes: 0 }, { id: 'woods', name: 'Wonder Woods', minutes: 0 }], example: null });
    expect(row(map, 'CG-12').spots).toEqual([]); // the Art and Music corner is not built yet
  });

  it('a spot that opens later shows under its goals with its subjects', () => {
    const story = { id: 'story', name: 'Story Nest', icon: '📖', open: true, place: { x: 0, z: -3.2, radius: 2.4 }, subjects: ['story:who'], tags: { 'story:who': { goal: 'CG-9', competency: 'C-9.5' } } };
    const spots = SPOTS.map((s) => (s.id === 'story' ? story : s));
    const p = freshProgress();
    const sub = subjectOf(p, 'story:who', ['fox', 'owl']);
    recordPrompt(sub, 'fox', 0, ['fox', 'owl'], { day: DAY });
    const map = learningMap({ parts: [{ subject: 'story:who', label: 'who', sub, order: ['fox', 'owl'], show: String }], progress: p, day: DAY, spots });
    expect(row(map, 'CG-9').spots.map((s) => s.name)).toEqual(['Story Nest']);
    expect(row(map, 'CG-9').view.learning).toBe('fox owl'); // both of its two items are in play
  });
});

describe('red and green note', () => {
  const rainbow = { id: 'rainbow', name: 'Rainbow Hill', icon: '🌈', open: true, place: { x: 0, z: -6.3, radius: 2.4 }, subjects: ['colour:en'], tags: { 'colour:en': { goal: 'CG-2', competency: 'C-2.1' } }, redGreen: [{ subject: 'colour:en', a: 'red', b: 'green' }] };
  const spots = SPOTS.map((s) => (s.id === 'rainbow' ? rainbow : s));
  const mixUpOn = (days) => {
    const p = freshProgress();
    const order = ['red', 'green', 'blue'];
    const sub = subjectOf(p, 'colour:en', order);
    for (const id of order) { sub.introduced.includes(id) || sub.introduced.push(id); sub.items[id] ??= { ...sub.items.red }; }
    for (const d of days) recordPrompt(sub, 'red', 1, order, { day: d, wrong: ['green'] });
    return p;
  };

  it('appears once she has mixed the two up on three different days', () => {
    expect(colourNote(mixUpOn([DAY - 4, DAY - 2, DAY]), spots)).toMatch(/few girls in a thousand/);
  });

  it('does not appear for many slips on only two days, or for other pairs', () => {
    expect(colourNote(mixUpOn([DAY, DAY, DAY, DAY - 1, DAY - 1]), spots)).toBeNull();
    const p = freshProgress();
    const sub = subjectOf(p, 'colour:en', ['red', 'blue']);
    sub.items.blue = { ...sub.items.red };
    for (const d of [DAY - 4, DAY - 2, DAY]) recordPrompt(sub, 'red', 1, ['red', 'blue'], { day: d, wrong: ['blue'] });
    expect(colourNote(p, spots)).toBeNull();
  });

  it('is silent while Rainbow Hill is not open', () => {
    const closed = SPOTS.map((s) => (s.id === 'rainbow' ? { ...rainbow, open: false } : s));
    expect(colourNote(mixUpOn([DAY - 4, DAY - 2, DAY]), closed)).toBeNull();
  });
});
