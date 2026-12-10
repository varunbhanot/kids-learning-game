// Intent: approved plan KILG-47, part island-frame: a spot is one registry entry; every item of every subject
// carries an NEP tag that exists in NCERT's list; Mithu suggests one spot a session (the weekly focus, else the
// spot with the most skills due); the three spots she knows behave as before.
import { describe, it, expect } from 'vitest';
import { SPOTS, openSpots, spotById, spotOfSubject, tagOf, subjectsOf, dueCount, suggestSpot, focusSpot, FOCUS_DAYS } from '../src/engine/spots.js';
import { RUNGS } from '../src/engine/ladder.js';
import { RAINBOW_SUBJECTS } from '../src/data/rainbow.js';
import { FARM_KINDS } from '../src/engine/numeracy.js';
import { NEP_GOALS, COMPETENCY_CODES, tagIsValid, SUBJECT_NEP } from '../src/data/nep.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { createSubject, newItem } from '../src/engine/adaptive.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { WOODS_KIND_NAMES, WOODS_LANGS, woodsSubject } from '../src/data/woods.js';
import { applySpotRow, spotRow } from '../src/ui/spotrow.js';

describe('spot registry', () => {
  it('opens the three spots she knows, Rainbow Hill and Wonder Woods, in the order of the island, and keeps the other chosen ones closed until their own part merges', () => {
    expect(openSpots().map((s) => s.id)).toEqual(['garden', 'pond', 'farm', 'rainbow', 'woods']);
    expect(SPOTS.map((s) => s.id)).toEqual(['garden', 'pond', 'farm', 'story', 'rainbow', 'woods', 'art']);
  });

  it('gives each spot a place inside the island whose tap area overlaps no other spot\'s', () => {
    for (const s of SPOTS) {
      expect(Math.hypot(s.place.x, s.place.z)).toBeLessThan(9);
      for (const o of SPOTS) if (o !== s) expect(Math.hypot(s.place.x - o.place.x, s.place.z - o.place.z)).toBeGreaterThanOrEqual(s.place.radius + o.place.radius);
    }
  });

  it('keeps every subject of the game in exactly one spot', () => {
    const everySubject = ['phonics', 'blend', 'akshar', 'join', 'matra', ...FARM_KINDS.map((k) => `farm:${k}`), ...RUNGS.map((r) => r.subject), ...RAINBOW_SUBJECTS, ...WOODS_KIND_NAMES.flatMap((k) => WOODS_LANGS.map((l) => woodsSubject(k, l)))];
    for (const name of everySubject) expect(spotOfSubject(name)).not.toBeNull();
    const all = SPOTS.flatMap((s) => s.subjects);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(all)).toEqual(new Set(everySubject));
  });

  it('puts a rung in the spot it is played in', () => {
    expect(spotOfSubject('rung:digraph')).toBe('garden');
    expect(spotOfSubject('rung:matralong')).toBe('pond');
    expect(spotOfSubject('farm:skip')).toBe('farm');
  });

  it('a spot added by one entry opens on the island, in the map data and in the suggestion', () => {
    const story = { id: 'story', name: 'Story Nest', icon: '📖', open: true, place: { x: 0, z: -3.2, radius: 2.4 }, subjects: ['story:who'], tags: { 'story:who': { goal: 'CG-9', competency: 'C-9.5' } } };
    const spots = SPOTS.map((s) => (s.id === 'story' ? story : s));
    expect(openSpots(spots).map((s) => s.id)).toEqual(['garden', 'pond', 'farm', 'story', 'rainbow', 'woods']);
    expect(tagOf('story:who', spots)).toEqual({ goal: 'CG-9', competency: 'C-9.5' });
    expect(tagOf('story:who')).toBeNull();
    expect(spotById('story', spots).open).toBe(true);
  });
});

describe('NEP tags', () => {
  it('lists the 13 goals of NCF-FS, each once, in order', () => {
    expect(NEP_GOALS.map((g) => g.code)).toEqual(Array.from({ length: 13 }, (_, i) => `CG-${i + 1}`));
  });

  it('tags every subject of every spot with a goal and competency that exist, the competency under its own goal', () => {
    for (const spot of SPOTS.filter((s) => s.open)) {
      for (const { name, tag } of subjectsOf(spot)) {
        expect(tag, `${name} has no tag`).not.toBeNull();
        expect(tagIsValid(tag), `${name} ${JSON.stringify(tag)}`).toBe(true);
      }
    }
  });

  it('tags the Hindi, English and maths subjects with the competencies KILG-4 mapped', () => {
    expect(tagOf('akshar')).toEqual({ goal: 'CG-10', competency: 'C-10.1' });
    expect(tagOf('join')).toEqual({ goal: 'CG-10', competency: 'C-10.3' });
    expect(tagOf('phonics')).toEqual({ goal: 'CG-11', competency: 'C-11.1' });
    expect(tagOf('farm:feed')).toEqual({ goal: 'CG-8', competency: 'C-8.3' });
    expect(tagOf('farm:pattern')).toEqual({ goal: 'CG-8', competency: 'C-8.2' });
    expect(tagOf('farm:shape')).toEqual({ goal: 'CG-8', competency: 'C-8.8' });
  });

  it('rejects a tag that names a competency under another goal, a competency NCERT does not list, or no goal', () => {
    expect(tagIsValid({ goal: 'CG-8', competency: 'C-11.1' })).toBe(false);
    expect(tagIsValid({ goal: 'CG-8', competency: 'C-8.99' })).toBe(false);
    expect(tagIsValid({ goal: 'CG-14', competency: 'C-14.1' })).toBe(false);
    expect(tagIsValid(null)).toBe(false);
    expect(COMPETENCY_CODES).toContain('C-8.10');
  });

  it('has a tag table entry for no subject that is not played anywhere', () => {
    for (const name of Object.keys(SUBJECT_NEP)) expect(spotOfSubject(name), name).not.toBeNull();
  });
});

describe('suggesting a spot', () => {
  const DAY = 20_600;
  // A save in which `n` items of the subject are got and due on `due`.
  const withDue = (progress, name, order, n, due) => {
    const sub = subjectOf(progress, name, order);
    for (const id of order.slice(0, n)) {
      if (!sub.items[id]) { sub.introduced.push(id); sub.items[id] = newItem(); }
      Object.assign(sub.items[id], { step: 2, box: 2, due });
    }
  };

  it('counts the skills due today in a spot, not the ones due later or not yet got', () => {
    const p = freshProgress();
    withDue(p, 'phonics', JOLLY_ORDER, 4, DAY);
    withDue(p, 'blend', ['sat', 'pin'], 2, DAY + 3);
    p.subjects.phonics.items.s.due = DAY - 2; // overdue counts
    p.subjects.phonics.items.a.box = 0; // not got yet
    expect(dueCount(spotById('garden'), p, DAY)).toBe(3);
    expect(dueCount(spotById('pond'), p, DAY)).toBe(0);
  });

  it('names the open spot with the most skills due today', () => {
    const p = freshProgress();
    withDue(p, 'phonics', JOLLY_ORDER, 3, DAY);
    withDue(p, 'akshar', AKSHAR_ORDER, 5, DAY);
    expect(suggestSpot({ progress: p, day: DAY })).toBe('pond');
  });

  it('a tie goes to the spot listed first, and nothing due means no suggestion', () => {
    const p = freshProgress();
    withDue(p, 'phonics', JOLLY_ORDER, 2, DAY);
    withDue(p, 'akshar', AKSHAR_ORDER, 2, DAY);
    expect(suggestSpot({ progress: p, day: DAY })).toBe('garden');
    expect(suggestSpot({ progress: freshProgress(), day: DAY })).toBeNull();
  });

  it('the weekly focus wins while it is under a week old and its spot is open', () => {
    const p = freshProgress();
    withDue(p, 'phonics', JOLLY_ORDER, 3, DAY);
    const settings = { focus: 'farm', focusSince: DAY - 2 };
    expect(suggestSpot({ progress: p, settings, day: DAY })).toBe('farm');
    expect(suggestSpot({ progress: p, settings: { focus: 'farm', focusSince: DAY - FOCUS_DAYS }, day: DAY })).toBe('garden');
    expect(focusSpot({ focus: 'story', focusSince: DAY }, DAY)).toBeNull(); // a closed spot is never suggested
    expect(suggestSpot({ progress: p, settings: { focus: 'story', focusSince: DAY }, day: DAY })).toBe('garden');
  });

  it('never suggests a spot that is not open, even with skills due', () => {
    const p = freshProgress();
    p.subjects['story:who'] = { ...createSubject(['a']), };
    withDue(p, 'phonics', JOLLY_ORDER, 1, DAY);
    expect(suggestSpot({ progress: p, day: DAY })).toBe('garden');
  });
});

describe('room on the island for seven spot buttons', () => {
  it('fits seven buttons in one row on a wide screen and two rows on a phone-wide one, none under 72 px', () => {
    expect(spotRow(7, 1366, 1024)).toMatchObject({ rows: 1, size: 120 });
    const narrow = spotRow(7, 820, 1180);
    expect(narrow.rows).toBe(2);
    expect(narrow.size).toBeGreaterThanOrEqual(72);
    const el = { dataset: {}, style: { setProperty() {} } };
    expect(applySpotRow(el, 7, 390, 844).rows).toBe(2);
  });
});
