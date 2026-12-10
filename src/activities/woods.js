// Wonder Woods prompts. Each builder returns plain data (cards, what Mithu says) so a prompt can be checked
// without a browser. The skills and their questions are in data/woods.js; each kind of question is its own
// engine subject in each language (`woods:homes:hi`), so the due, new and mixed-up logic is the engine's.
import { pickNext, choicesFor } from '../engine/adaptive.js';
import { WOODS_KINDS, woodsSubject } from '../data/woods.js';
import { topZone } from '../world/layout.js';

const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const CARDS = 3;

const shuffle = (list, rng) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Which kind of a topic to ask next: one with a skill due today first, else any kind but the one just asked
// (a topic with one kind asks it again). `progress` is read only, so asking never creates a subject.
export function pickKind(topic, { progress, lang, day, rng = Math.random, last = null }) {
  const kinds = topic.kinds;
  const dueIn = (kind) => {
    const sub = progress.subjects[woodsSubject(kind, lang)];
    return !!sub && sub.introduced.some((id) => (sub.items[id].box ?? 0) >= 1 && sub.items[id].due <= day);
  };
  const due = kinds.filter(dueIn);
  const pool = due.length ? due : kinds.filter((k) => k !== last);
  const list = pool.length ? pool : kinds;
  return list[Math.floor(rng() * list.length)];
}

// The cards of a "map" question: the right picture and two wrong ones from the same group. Items she has
// already met come first, and the card she most often tapped instead (engine rule) comes back beside it; a
// group she has met too little of is filled from the rest, since a wrong picture needs no skill of its own.
function mapCards(kind, sub, target, rng) {
  const def = kind.items.find((i) => i.id === target);
  const mates = kind.items.filter((i) => (i.group ?? '') === (def.group ?? '') && i.id !== target && i.icon !== def.icon);
  const allowed = (id) => mates.some((m) => m.id === id);
  const ids = choicesFor(sub, target, CARDS, rng, allowed);
  const spare = shuffle(mates.filter((m) => !ids.includes(m.id)), rng);
  while (ids.length < CARDS && spare.length) ids.push(spare.shift().id);
  return shuffle(ids, rng).map((id) => ({ id, icon: kind.items.find((i) => i.id === id).icon }));
}

// The cards of a "class" question: one member and two foils, so exactly one picture is right.
function classCards(kind, target, rng) {
  const member = kind.items.find((i) => i.id === target);
  const foils = shuffle(kind.foils, rng).slice(0, CARDS - 1).map((f) => ({ id: `foil:${f.id}`, icon: f.icon }));
  return shuffle([{ id: member.id, icon: member.icon }, ...foils], rng);
}

// The picture she is asked about ("the bird"), placed in the band above the cards, never tappable.
function stillCard(icon, w, h) {
  const zone = topZone(w, h);
  const size = Math.min(150, zone.bottom - zone.top);
  const cy = (zone.top + zone.bottom) / 2;
  return { id: 'asked', icon, bare: true, still: true, at: { x: 0, y: 0.5 - cy / h, size: size / Math.min(w, h) } };
}

// One prompt of a kind. `sub` is the kind's engine subject in `lang` (see woodsSubject).
export function woodsPrompt(kindName, { sub, lang = 'en', rng = Math.random, w = 1180, h = 820 }) {
  const kind = WOODS_KINDS[kindName];
  const target = pickNext(sub, rng).id;
  const def = kind.items.find((i) => i.id === target);
  const cards = kind.type === 'map' ? mapCards(kind, sub, target, rng) : classCards(kind, target, rng);
  const ask = kind.type === 'map' ? def.ask : kind.ask;
  const shown = kind.type === 'map' && def.show ? [stillCard(def.show, w, h)] : [];
  return {
    kind: kindName,
    subjectName: woodsSubject(kindName, lang),
    target,
    optionIds: cards.map((c) => c.id),
    cards: [...shown, ...cards.map((c, i) => ({ ...c, petal: PETALS[i % PETALS.length] }))],
    parts: [{ text: ask[lang], lang }],
  };
}
