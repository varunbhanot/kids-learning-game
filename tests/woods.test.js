// Intent: approved plan KILG-47, part wonder-woods: Wonder Woods asks about animal homes and babies, plants,
// weather and clothes, day and night, body and senses, safe and healthy choices and simple cause and effect,
// about 70 skills, each tracked on the engine in each language, each with an NEP tag. The plan's fairness rule
// holds for every question: one clear right picture, answered by a tap, three cards, no home habit or mood.
import { describe, it, expect } from 'vitest';
import {
  WOODS_KINDS, WOODS_KIND_NAMES, WOODS_TOPICS, WOODS_LANGS, woodsSubject, parseWoodsSubject, kindOrder, woodsItemCount, skillName,
} from '../src/data/woods.js';
import { woodsPrompt, pickKind } from '../src/activities/woods.js';
import { SPOTS, spotById, spotOfSubject, tagOf } from '../src/engine/spots.js';
import { tagIsValid } from '../src/data/nep.js';
import { learningMap } from '../src/engine/learningmap.js';
import { fixedLines, clipKey } from '../src/audio/lines.js';
import { STRINGS } from '../src/data/strings.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { newItem, recordPrompt, createSubject } from '../src/engine/adaptive.js';

const DAY = 20_600;
const seeded = (seed) => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); };
const subFor = (kind) => createSubject(kindOrder(kind));
// Every item of a kind is introduced, as it is once she has met them all.
function metAll(kind) {
  const sub = createSubject(kindOrder(kind));
  for (const id of kindOrder(kind)) if (!sub.items[id]) { sub.introduced.push(id); sub.items[id] = newItem(); }
  return sub;
}

describe('the skills', () => {
  it('are about 70 or more in all, from the seven topics the plan names, each kind in exactly one topic', () => {
    expect(woodsItemCount()).toBeGreaterThanOrEqual(70);
    expect(WOODS_TOPICS.map((t) => t.id)).toEqual(['animals', 'plants', 'weather', 'daynight', 'body', 'safe', 'why']);
    const placed = WOODS_TOPICS.flatMap((t) => t.kinds);
    expect(placed.slice().sort()).toEqual(WOODS_KIND_NAMES.slice().sort());
  });

  it('have an id of their own within a kind, and a picture', () => {
    for (const [name, kind] of Object.entries(WOODS_KINDS)) {
      const ids = kind.items.map((i) => i.id);
      expect(new Set(ids).size, name).toBe(ids.length);
      for (const i of kind.items) expect(i.icon, `${name}.${i.id}`).toBeTruthy();
    }
  });

  it('are asked in English and in Hindi, in different words', () => {
    for (const [name, kind] of Object.entries(WOODS_KINDS)) {
      const asks = kind.type === 'class' ? [kind.ask] : kind.items.map((i) => i.ask);
      for (const ask of asks) {
        expect(ask.en, name).toMatch(/\?$/);
        expect(ask.hi, name).toMatch(/[ऀ-ॿ]/);
        expect(ask.hi, name).not.toBe(ask.en);
      }
    }
  });

  it('carry an NEP goal and competency that NCERT lists, the competency under its own goal', () => {
    for (const [name, kind] of Object.entries(WOODS_KINDS)) {
      expect(tagIsValid(kind.tag), name).toBe(true);
      for (const lang of WOODS_LANGS) expect(tagOf(woodsSubject(name, lang))).toEqual(kind.tag);
    }
  });

  it('live in the Wonder Woods spot, every kind in both languages, and in no other spot', () => {
    const woods = spotById('woods');
    expect(woods.open).toBe(true);
    expect(woods.subjects).toHaveLength(WOODS_KIND_NAMES.length * 2);
    for (const name of woods.subjects) expect(spotOfSubject(name)).toBe('woods');
    expect(parseWoodsSubject('woods:homes:hi')).toEqual({ kind: 'homes', lang: 'hi' });
    expect(parseWoodsSubject('woods:homes:fr')).toBeNull();
    expect(parseWoodsSubject('farm:feed')).toBeNull();
  });
});

// Source: the plan's fairness rule, "one clear right answer, answered by a tap with no reading, cannot reach
// known by luck, and a miss cannot be explained by mood, shyness or culture".
describe('every question has one right picture among three', () => {
  it('has foils that are never members, and enough of them, in each class question', () => {
    for (const [name, kind] of Object.entries(WOODS_KINDS).filter(([, k]) => k.type === 'class')) {
      const members = new Set(kind.items.flatMap((i) => [i.id, i.icon]));
      expect(kind.foils.length, name).toBeGreaterThanOrEqual(2);
      for (const f of kind.foils) { expect(members.has(f.id), `${name} foil ${f.id}`).toBe(false); expect(members.has(f.icon), `${name} foil ${f.icon}`).toBe(false); }
    }
  });

  it('keeps each group of a map question to three or more answers with different pictures, so three cards always exist', () => {
    for (const [name, kind] of Object.entries(WOODS_KINDS).filter(([, k]) => k.type === 'map')) {
      const groups = new Map();
      for (const i of kind.items) groups.set(i.group ?? '', [...(groups.get(i.group ?? '') ?? []), i.icon]);
      for (const [group, icons] of groups) {
        expect(icons.length, `${name}/${group}`).toBeGreaterThanOrEqual(3);
        expect(new Set(icons).size, `${name}/${group} repeats a picture`).toBe(icons.length);
      }
    }
  });

  it.each(WOODS_LANGS)('builds three tappable cards, one of them the target, none repeating a picture, for every skill in %s', (lang) => {
    for (const kindName of WOODS_KIND_NAMES) {
      const kind = WOODS_KINDS[kindName];
      const rng = seeded(7);
      const seen = new Set();
      for (let n = 0; n < 200; n++) {
        const p = woodsPrompt(kindName, { sub: metAll(kindName), lang, rng });
        seen.add(p.target);
        const tappable = p.cards.filter((c) => !c.still);
        expect(tappable.map((c) => c.id), `${kindName} ${p.target}`).toEqual(p.optionIds);
        expect(p.optionIds).toHaveLength(3);
        expect(p.optionIds).toContain(p.target);
        const icons = tappable.map((c) => c.icon);
        expect(new Set(icons).size, `${kindName} ${p.target} ${icons}`).toBe(3);
        if (kind.type === 'class') {
          // exactly one card is a member of the class; the others are foils
          const memberIcons = new Set(kind.items.map((i) => i.icon));
          expect(icons.filter((i) => memberIcons.has(i))).toEqual([kind.items.find((i) => i.id === p.target).icon]);
        } else {
          // every wrong card is the right answer of another skill of the group, never this skill's picture
          const mine = kind.items.find((i) => i.id === p.target);
          const mates = kind.items.filter((i) => (i.group ?? '') === (mine.group ?? '') && i.id !== p.target).map((i) => i.icon);
          for (const c of tappable.filter((x) => x.id !== p.target)) expect(mates).toContain(c.icon);
        }
        expect(p.parts).toEqual([{ text: kind.type === 'class' ? kind.ask[lang] : kind.items.find((i) => i.id === p.target).ask[lang], lang }]);
      }
      expect(seen, `${kindName} never asked some skill`).toEqual(new Set(kindOrder(kindName)));
    }
  });

  it('shows the thing a map question is about as a card she cannot tap', () => {
    const p = woodsPrompt('homes', { sub: metAll('homes'), lang: 'en', rng: seeded(3) });
    const asked = p.cards.filter((c) => c.still);
    expect(asked).toHaveLength(1);
    expect(asked[0].icon).toBe(WOODS_KINDS.homes.items.find((i) => i.id === p.target).show);
    expect(woodsPrompt('eggs', { sub: metAll('eggs'), rng: seeded(3) }).cards.some((c) => c.still)).toBe(false);
  });

  it('puts the picture she mixes up with the right one beside it once the skill is known well', () => {
    const sub = metAll('homes');
    const target = 'bird';
    Object.assign(sub.items[target], { step: 2, box: 3, due: DAY + 7 });
    sub.items[target].confused = { snail: 4 };
    let asked = 0;
    const rng = seeded(11);
    for (let n = 0; n < 400 && asked < 12; n++) {
      const p = woodsPrompt('homes', { sub, rng });
      if (p.target !== target) continue;
      asked += 1;
      expect(p.optionIds, 'the mixed-up picture is missing').toContain('snail');
    }
    expect(asked).toBeGreaterThanOrEqual(12);
  });
});

describe('each language is tracked on its own', () => {
  it('keeps the English and the Hindi skill as two engine subjects, so right answers in one never mark the other', () => {
    const p = freshProgress();
    const en = subjectOf(p, woodsSubject('fruit', 'en'), kindOrder('fruit'));
    const hi = subjectOf(p, woodsSubject('fruit', 'hi'), kindOrder('fruit'));
    expect(en).not.toBe(hi);
    recordPrompt(en, 'mango', 0, kindOrder('fruit'), { day: DAY });
    recordPrompt(en, 'mango', 0, kindOrder('fruit'), { day: DAY });
    expect(en.items.mango.box).toBe(1);
    expect(hi.items.mango.box).toBe(0);
    expect(hi.items.mango.right).toBe(0);
  });

  it('asks in the language of the subject', () => {
    expect(woodsPrompt('fruit', { sub: subFor('fruit'), lang: 'hi', rng: seeded(1) }).parts[0].text).toBe('कौन सा फल है?');
    expect(woodsPrompt('fruit', { sub: subFor('fruit'), lang: 'en', rng: seeded(1) }).parts[0].text).toBe('Which one is a fruit?');
    expect(woodsPrompt('fruit', { sub: subFor('fruit'), lang: 'hi', rng: seeded(1) }).subjectName).toBe('woods:fruit:hi');
  });
});

describe('choosing the kind to ask', () => {
  const topic = WOODS_TOPICS.find((t) => t.id === 'animals');
  const save = () => freshProgress();

  it('asks the kind with a skill due today before the others', () => {
    const p = save();
    const sub = subjectOf(p, woodsSubject('eggs', 'en'), kindOrder('eggs'));
    Object.assign(sub.items.hen, { step: 2, box: 1, due: DAY });
    for (let n = 0; n < 40; n++) expect(pickKind(topic, { progress: p, lang: 'en', day: DAY, rng: seeded(n + 1) })).toBe('eggs');
  });

  it('does not look at the other language when it asks for what is due', () => {
    const p = save();
    const sub = subjectOf(p, woodsSubject('eggs', 'hi'), kindOrder('eggs'));
    Object.assign(sub.items.hen, { step: 2, box: 1, due: DAY });
    const kinds = new Set(Array.from({ length: 80 }, (_, n) => pickKind(topic, { progress: p, lang: 'en', day: DAY, rng: seeded(n + 1) })));
    expect(kinds.size).toBeGreaterThan(1);
  });

  it('never repeats the kind it just asked while another is left, and makes no subject', () => {
    const p = save();
    for (const last of topic.kinds) for (let n = 0; n < 30; n++) expect(pickKind(topic, { progress: p, lang: 'en', day: DAY, rng: seeded(n + 5), last })).not.toBe(last);
    expect(p.subjects).toEqual({});
  });

  it('asks a topic with a single kind again', () => {
    expect(pickKind({ kinds: ['homes'] }, { progress: save(), lang: 'en', day: DAY, last: 'homes' })).toBe('homes');
  });
});

describe('the grown-up view', () => {
  it('names a class skill with its picture and a map skill by what it is about', () => {
    expect(skillName('fruit', 'mango')).toBe('🥭 mango');
    expect(skillName('homes', 'fish')).toBe('fish');
  });

  it('shows what she has learned of animals and plants under Care for nature, with Wonder Woods and its minutes', () => {
    const p = freshProgress();
    const order = kindOrder('homes');
    const sub = subjectOf(p, woodsSubject('homes', 'en'), order);
    recordPrompt(sub, 'bird', 0, order, { day: DAY });
    recordPrompt(sub, 'bird', 0, order, { day: DAY });
    p.played = { [DAY]: { woods: 180 } };
    const map = learningMap({ parts: [{ subject: woodsSubject('homes', 'en'), label: 'animal homes, English', sub, order, show: (x) => skillName('homes', x) }], progress: p, day: DAY });
    const row = map.rows.find((r) => r.code === 'CG-6');
    expect(row.spots).toEqual([{ id: 'woods', name: 'Wonder Woods', minutes: 3 }]);
    expect(row.view.learning).toContain('bird');
    expect(row.leftToYou).toBe(false);
  });

  it('places Wonder Woods under every goal the plan lists for it and under no goal left to the grown-up', () => {
    const map = learningMap({ parts: [], progress: freshProgress(), day: DAY });
    const withWoods = map.rows.filter((r) => r.spots.some((s) => s.id === 'woods')).map((r) => r.code);
    expect(withWoods).toEqual(['CG-1', 'CG-2', 'CG-6', 'CG-7', 'CG-8']);
    for (const code of ['CG-3', 'CG-5', 'CG-13']) expect(map.rows.find((r) => r.code === code).spots).toEqual([]);
  });
});

describe('Mithu\'s voice', () => {
  it('has a clip line for the welcome and for every question, in both languages', () => {
    const lines = new Set(fixedLines().map((l) => clipKey(l.lang, l.text)));
    for (const lang of WOODS_LANGS) {
      expect(lines.has(clipKey(lang, STRINGS[lang].woodsWelcome))).toBe(true);
      for (const kind of Object.values(WOODS_KINDS)) for (const x of kind.type === 'class' ? [kind] : kind.items) expect(lines.has(clipKey(lang, x.ask[lang])), x.ask[lang]).toBe(true);
    }
  });

  it('suggests Wonder Woods in both languages (the island frame already says it)', () => {
    expect(STRINGS.en.suggest.woods).toBe('Shall we visit Wonder Woods?');
    expect(STRINGS.hi.suggest.woods).toMatch(/वंडर वुड्स/);
    expect(SPOTS.some((s) => s.id === 'woods')).toBe(true);
  });
});
