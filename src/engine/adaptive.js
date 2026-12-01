// Adaptive practice, kept out of sight. Each item is meeting (0), getting it (1)
// or steady (2). A first-try right answer moves it up one step; a miss moves it
// down one step. Nothing here is ever shown to the child.
export const MEETING = 0;
export const GETTING_IT = 1;
export const STEADY = 2;
export const START_COUNT = 3;
const CYCLE_FAMILIAR = 7;
const CYCLE_LENGTH = 10;
const CURRENT_WINDOW = 5;
const STEADY_NEEDED = 4;

export function createSubject(order) {
  const subject = { introduced: [], items: {}, cycle: [], missStreak: 0, completed: 0, lastId: null };
  for (const id of order.slice(0, START_COUNT)) introduce(subject, id);
  return subject;
}

function introduce(subject, id) {
  subject.introduced.push(id);
  subject.items[id] = { step: MEETING, seen: 0, right: 0, missed: 0 };
}

export const stepOf = (subject, id) => subject.items[id]?.step ?? MEETING;
export const isFamiliar = (subject, id) => subject.items[id]?.step >= GETTING_IT;
export const steadyCount = (subject) =>
  subject.introduced.filter((id) => subject.items[id].step === STEADY).length;

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 7 of every 10 prompts come from familiar items; the rest introduce or revisit newer ones.
function nextSlot(subject, rng) {
  if (subject.cycle.length === 0) {
    subject.cycle = shuffle(
      Array.from({ length: CYCLE_LENGTH }, (_, i) => (i < CYCLE_FAMILIAR ? 'familiar' : 'newer')),
      rng,
    );
  }
  return subject.cycle.shift();
}

function pickFrom(ids, subject, rng) {
  const fresh = ids.filter((id) => id !== subject.lastId);
  const pool = fresh.length ? fresh : ids;
  return pool[Math.floor(rng() * pool.length)];
}

// Returns { id, easy }. After two misses in a row the next prompt is an easy one:
// the steadiest item she knows.
export function pickNext(subject, rng = Math.random) {
  const ids = subject.introduced;
  if (subject.missStreak >= 2) {
    const best = Math.max(...ids.map((id) => stepOf(subject, id)));
    const easiest = ids.filter((id) => stepOf(subject, id) === best);
    return { id: pickFrom(easiest, subject, rng), easy: true };
  }
  const slot = nextSlot(subject, rng);
  const familiar = ids.filter((id) => isFamiliar(subject, id));
  const newer = ids.filter((id) => !isFamiliar(subject, id));
  let pool = slot === 'familiar' ? familiar : newer;
  if (pool.length === 0) pool = slot === 'familiar' ? newer : familiar;
  return { id: pickFrom(pool, subject, rng), easy: false };
}

// Call once per finished prompt. `misses` counts wrong taps before the right one.
export function recordPrompt(subject, id, misses, order) {
  const item = subject.items[id];
  item.seen += 1;
  if (misses === 0) {
    item.right += 1;
    item.step = Math.min(STEADY, item.step + 1);
    subject.missStreak = 0;
  } else {
    item.missed += 1;
    item.step = Math.max(MEETING, item.step - 1);
    subject.missStreak += misses;
  }
  subject.lastId = id;
  subject.completed += 1;
  return maybeIntroduce(subject, order);
}

// A new item joins when 4 of the 5 most recently introduced are steady
// (all of them when fewer than 4 are in play).
export function maybeIntroduce(subject, order) {
  const next = order.find((id) => !subject.items[id]);
  if (!next) return null;
  const recent = subject.introduced.slice(-CURRENT_WINDOW);
  const steady = recent.filter((id) => subject.items[id].step === STEADY).length;
  if (steady >= Math.min(STEADY_NEEDED, recent.length)) {
    introduce(subject, next);
    return next;
  }
  return null;
}

// Distractors come from items already introduced, never the answer; the order is shuffled.
export function choicesFor(subject, id, count, rng = Math.random, allowed = () => true) {
  const others = shuffle(subject.introduced.filter((x) => x !== id && allowed(x)), rng).slice(0, count - 1);
  return shuffle([id, ...others], rng);
}
