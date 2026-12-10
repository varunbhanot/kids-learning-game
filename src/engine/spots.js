// The play spots of the island. A spot is added by one entry here (name, place, subjects, NEP tags) plus its
// own activity and data files; the island, the button row, the learning map, the suggestion and the home ideas
// all read this list. `open: false` keeps a spot off the island and out of the map until its activity is built.
//
// `place` is where it stands on the island (x and z in world units, radius of the tap target). The garden, the
// pond and the farm have their scenery in world/world.js; a spot without scenery of its own gets a small
// marker from `place`.
import { RUNGS } from './ladder.js';
import { FARM_KINDS } from './numeracy.js';
import { SUBJECT_NEP } from '../data/nep.js';
import { WOODS_KINDS, WOODS_KIND_NAMES, WOODS_LANGS, woodsSubject } from '../data/woods.js';
import { RAINBOW_SUBJECTS, RAINBOW_TAGS, RED_GREEN } from '../data/rainbow.js';

const rungSubjects = (spot) => RUNGS.filter((r) => r.spot === spot).map((r) => r.subject);
const unique = (list) => [...new Set(list)];

// Wonder Woods keeps each kind of question apart in each language, so its subjects are kind by language.
const woodsSubjects = WOODS_KIND_NAMES.flatMap((kind) => WOODS_LANGS.map((lang) => woodsSubject(kind, lang)));
const woodsTags = Object.fromEntries(WOODS_KIND_NAMES.flatMap((kind) => WOODS_LANGS.map((lang) => [woodsSubject(kind, lang), WOODS_KINDS[kind].tag])));

export const SPOTS = [
  { id: 'garden', name: 'Sound Garden', icon: '🌸', open: true, place: { x: -5.5, z: 1.5, radius: 3.2 }, subjects: ['phonics', 'blend', ...rungSubjects('garden')], tags: {} },
  { id: 'pond', name: 'Akshar Pond', icon: '🪷', open: true, place: { x: 5.5, z: 1.5, radius: 3.2 }, subjects: ['akshar', 'join', 'matra', ...rungSubjects('pond')], tags: {} },
  { id: 'farm', name: 'Counting Farm', icon: '🐇', open: true, place: { x: 0, z: 5.2, radius: 3 }, subjects: unique([...FARM_KINDS.map((k) => `farm:${k}`), ...rungSubjects('farm')]), tags: {} },
  // The four spots the grown-up chose for NEP's other goals. Each opens when its own part merges: it sets
  // `open: true`, lists its subjects with their tags and adds its activity.
  { id: 'story', name: 'Story Nest', icon: '🦉', open: false, place: { x: 0, z: -3.2, radius: 1.5 }, subjects: [], tags: {} },
  // Rainbow Hill tracks each skill apart in each language (rainbow:name:en, rainbow:name:hi and so on).
  { id: 'rainbow', name: 'Rainbow Hill', icon: '🌈', open: true, place: { x: 0, z: -6.3, radius: 1.5 }, subjects: RAINBOW_SUBJECTS, tags: RAINBOW_TAGS, redGreen: RED_GREEN },
  { id: 'woods', name: 'Wonder Woods', icon: '🌳', open: true, place: { x: -5.8, z: -4.6, radius: 2 }, subjects: woodsSubjects, tags: woodsTags },
  { id: 'art', name: 'Art and Music corner', icon: '🎨', open: false, place: { x: 5.8, z: -4.6, radius: 2 }, subjects: [], tags: {} },
];

export const openSpots = (spots = SPOTS) => spots.filter((s) => s.open);
export const spotById = (id, spots = SPOTS) => spots.find((s) => s.id === id) ?? null;
export const spotOfSubject = (name, spots = SPOTS) => spots.find((s) => s.subjects.includes(name))?.id ?? null;

// The NEP tag of every item of a subject, or null for a subject nobody registered.
export function tagOf(subject, spots = SPOTS) {
  if (SUBJECT_NEP[subject]) return SUBJECT_NEP[subject];
  for (const s of spots) if (s.tags[subject]) return s.tags[subject];
  return null;
}

// Every subject a spot tracks, with its tag; the tag test reads this.
export const subjectsOf = (spot, spots = SPOTS) => spot.subjects.map((name) => ({ name, tag: tagOf(name, spots) }));

// Skills that are due today in one spot: items she has got (box 1 and up) whose day has come.
export function dueCount(spot, progress, day) {
  let n = 0;
  for (const name of spot.subjects) {
    const sub = progress.subjects[name];
    if (!sub) continue;
    for (const id of sub.introduced) {
      const item = sub.items[id];
      if ((item.box ?? 0) >= 1 && item.due <= day) n += 1;
    }
  }
  return n;
}

export const FOCUS_DAYS = 7;
// The weekly focus the grown-up set, while it is under a week old and its spot is open.
export const focusSpot = (settings, day, spots = SPOTS) =>
  (settings.focus && day - (settings.focusSince ?? 0) < FOCUS_DAYS ? openSpots(spots).find((s) => s.id === settings.focus) ?? null : null);

// The one spot Mithu names once a session: the weekly focus the grown-up set when that spot is open,
// otherwise the open spot with the most skills due today (the first listed wins a tie). Nothing due and no
// focus means no suggestion, so a new tablet never nudges.
export function suggestSpot({ progress, settings = {}, day, spots = SPOTS }) {
  const open = openSpots(spots);
  const focus = focusSpot(settings, day, spots);
  if (focus) return focus.id;
  let best = null;
  let bestDue = 0;
  for (const s of open) {
    const due = dueCount(s, progress, day);
    if (due > bestDue) { best = s; bestDue = due; }
  }
  return best?.id ?? null;
}
