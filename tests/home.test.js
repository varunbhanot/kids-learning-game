// Intent: approved plan KILG-47, question 2 as answered: one try-at-home idea a day from what she played (about 40
// ideas), and one goodnight mission a day (about 30), needing no materials, never checked; plus the saved settings
// the island frame adds (weekly focus, missions on or off).
import { describe, it, expect } from 'vitest';
import { HOME_IDEAS, MISSIONS, MISSION_LEAD } from '../src/data/home.js';
import { homeIdea, missionFor } from '../src/engine/home.js';
import { freshProgress, addPlayTime } from '../src/engine/progress.js';
import { loadSettings, saveSettings, DEFAULTS } from '../src/engine/settings.js';
import { SPOTS } from '../src/engine/spots.js';

const DAY = 20_600;

describe('goodnight missions', () => {
  it('has about thirty, each said in English and Hindi', () => {
    expect(MISSIONS.length).toBe(30);
    for (const m of MISSIONS) {
      expect(m.en.length).toBeGreaterThan(8);
      expect(m.hi).toMatch(/[ऀ-ॿ]/);
    }
    expect(MISSION_LEAD.hi).toMatch(/[ऀ-ॿ]/);
  });

  it('gives a different mission on each of 30 days in a row, and the same one all day', () => {
    const month = Array.from({ length: 30 }, (_, i) => missionFor(DAY + i).en);
    expect(new Set(month).size).toBe(30);
    expect(missionFor(DAY)).toBe(missionFor(DAY));
  });

  it('asks for nothing that needs buying, going outside or a screen, and never scores', () => {
    const text = MISSIONS.map((m) => m.en).join(' ').toLowerCase();
    for (const word of ['buy', 'outside', 'street', 'screen', 'score', 'points', 'prize', 'sweet', 'stove', 'knife']) expect(text).not.toContain(word);
  });
});

describe('try-at-home ideas', () => {
  it('has about forty, each tied to a spot or to nothing in particular', () => {
    expect(HOME_IDEAS.length).toBe(40);
    const spots = new Set([...SPOTS.map((s) => s.id), 'any']);
    for (const i of HOME_IDEAS) expect(spots.has(i.spot)).toBe(true);
  });

  it('after Rainbow Hill play would suggest finding three red things, and before any play suggests a general idea', () => {
    expect(HOME_IDEAS.some((i) => i.spot === 'rainbow' && i.text === 'Find three red things at home.')).toBe(true);
    const idle = homeIdea(freshProgress(), DAY);
    expect(idle.spot).toBeNull();
    expect(HOME_IDEAS.find((i) => i.text === idle.text).spot).toBe('any');
  });

  it('picks from the spot she played most recently within the week, and ignores older play', () => {
    const p = freshProgress();
    addPlayTime(p, 'garden', 5, DAY - 3);
    addPlayTime(p, 'pond', 5, DAY - 1);
    const idea = homeIdea(p, DAY);
    expect(idea.spot).toBe('pond');
    expect(HOME_IDEAS.find((i) => i.text === idea.text).spot).toBe('pond');
    const old = freshProgress();
    addPlayTime(old, 'garden', 5, DAY - 8);
    expect(homeIdea(old, DAY).spot).toBeNull();
  });

  it('never picks an idea for a spot that is not open yet, however it was played', () => {
    const p = freshProgress();
    addPlayTime(p, 'woods', 5, DAY);
    expect(homeIdea(p, DAY).spot).toBeNull();
  });
});

describe('saved settings the frame adds', () => {
  const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

  it('defaults to missions on and no focus, and round-trips both', () => {
    expect(DEFAULTS).toMatchObject({ missions: true, focus: '', focusSince: 0 });
    const store = memory();
    saveSettings({ ...DEFAULTS, missions: false, focus: 'pond', focusSince: DAY }, store);
    expect(loadSettings(store)).toMatchObject({ missions: false, focus: 'pond', focusSince: DAY });
  });

  it('an older save without them loads with the defaults, and a wrong type is ignored', () => {
    const store = memory();
    store.setItem('mithu.settings.v1', JSON.stringify({ name: 'Mithu', playMinutes: 10, missions: 'yes', focus: 5, focusSince: 1.5 }));
    expect(loadSettings(store)).toMatchObject({ name: 'Mithu', playMinutes: 10, missions: true, focus: '', focusSince: 0 });
  });
});
