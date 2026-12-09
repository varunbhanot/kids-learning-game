// Adaptive practice, kept out of sight. A new item climbs meeting (0), getting it (1), steady (2);
// the first time it is steady it is "got it today" and enters the spaced boxes:
//   box 1 got it today, asked next day; box 2 asked in 3 days; box 3 asked in a week; box 4 known.
// A first-try right answer on or after the day it is due moves it up one box; a miss moves it down one,
// never below box 1. Known therefore means right answers on 4 different days spanning at least 11 days
// (0, 1, 4, 11). Days are whole local days (dayNumber) from the tablet's own clock.
// Nothing here is ever shown to the child.
export const MEETING = 0;
export const GETTING_IT = 1;
export const STEADY = 2;
export const START_COUNT = 3;
export const BOX_KNOWN = 4;
// Days until the next ask once an item sits in box 1, 2 and 3; a known item returns every 25 days (3 to 4 weeks).
export const BOX_GAP = { 1: 1, 2: 3, 3: 7 };
export const KNOWN_GAP = 25;
export const MAX_DUE_PER_SESSION = 20;
const CYCLE_FAMILIAR = 7;
const CYCLE_LENGTH = 10;
const CURRENT_WINDOW = 5;
const STEADY_NEEDED = 4;
const MIXUP_DAYS_KEPT = 14;
const MIXED_UP_FROM_BOX = 3; // a mix-up is offered as a distractor from the asked-in-a-week box on

// Whole local calendar days since 1970. A time-zone or daylight-saving shift cannot repeat or skip a day number;
// a tablet clock set back or forward can, and items then simply come due earlier or later.
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

export const newItem = () => ({ step: MEETING, seen: 0, right: 0, missed: 0, box: 0, due: 0, daysRight: 0, lastRightDay: null, confused: {}, confusedOn: {}, grown: 0 });

// One play session = one page load or one wake-up, and never spans two days (a tablet left open overnight
// starts a new one); the due-item caps are per session and never saved.
let sessionEpoch = 0;
export const beginSession = () => { sessionEpoch += 1; };
const sessions = new WeakMap();
function sessionOf(subject, day) {
  let s = sessions.get(subject);
  if (!s || s.epoch !== sessionEpoch || s.day !== day) {
    s = { epoch: sessionEpoch, day, dueAsked: new Set(), waitingAsked: new Set() };
    sessions.set(subject, s);
  }
  return s;
}

export function createSubject(order) {
  const subject = { introduced: [], items: {}, cycle: [], missStreak: 0, completed: 0, lastId: null };
  for (const id of order.slice(0, START_COUNT)) introduce(subject, id);
  return subject;
}

function introduce(subject, id) {
  subject.introduced.push(id);
  subject.items[id] = newItem();
}

export const stepOf = (subject, id) => subject.items[id]?.step ?? MEETING;
export const isFamiliar = (subject, id) => subject.items[id]?.step >= GETTING_IT;
export const steadyCount = (subject) =>
  subject.introduced.filter((id) => subject.items[id].step === STEADY).length;
export const isKnown = (subject, id) => boxOf(subject.items[id]) >= BOX_KNOWN;
export const knownCount = (subject) => subject.introduced.filter((id) => isKnown(subject, id)).length;
// Items right on at least `days` different days: what opens the harder games, so two lucky taps in a row never do.
export const daysRightCount = (subject, days = 2) =>
  subject.introduced.filter((id) => (subject.items[id].daysRight ?? 0) >= days).length;
const boxOf = (item) => item?.box ?? 0; // hand-made items in tests may lack the spaced fields

// What the island draws for an item: nothing (0), a bud once she has got it (1, box 1 on) and a bloom once she
// knows it (2, the known box). `grown` is the highest stage ever reached, so a later miss, which drops a box,
// never takes a bud or bloom off the island. Saves from before the island have no `grown`; the box covers them.
export const BUD = 1;
export const BLOOM = 2;
export const grownOf = (item) => Math.max(item?.grown ?? 0, boxOf(item) >= BOX_KNOWN ? BLOOM : boxOf(item) >= 1 ? BUD : 0);
const isDue = (item, day) => boxOf(item) >= 1 && item.due <= day;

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

// Items in box 2 and later (asked in 3 days, in a week, known) wait for their day: when not due they come at
// most once a session and only when nothing else is left: a right answer off their day moves nothing, while a slip would drop a box.
const waitsForDay = (item) => boxOf(item) >= 2;

// Familiar items in the order they are worth asking: due today (at most 20 distinct a session, the rest
// wait a day), then items still being learned (not yet got it today, or got it today), then the rest that are not due, each at most once a session.
function familiarPool(subject, day) {
  const ses = sessionOf(subject, day);
  const familiar = subject.introduced.filter((id) => isFamiliar(subject, id));
  const due = familiar.filter((id) => isDue(subject.items[id], day) && (ses.dueAsked.has(id) || ses.dueAsked.size < MAX_DUE_PER_SESSION));
  if (due.length) return due;
  const learning = familiar.filter((id) => !waitsForDay(subject.items[id]) && !isDue(subject.items[id], day));
  if (learning.length) return learning;
  return familiar.filter((id) => waitsForDay(subject.items[id]) && !isDue(subject.items[id], day) && !ses.waitingAsked.has(id));
}

function remember(subject, id, day) {
  const item = subject.items[id];
  const ses = sessionOf(subject, day);
  if (isDue(item, day)) ses.dueAsked.add(id);
  else if (waitsForDay(item)) ses.waitingAsked.add(id);
}

// Returns { id, easy }. After two misses in a row the next prompt is an easy one:
// one of her steadiest items, leaving out items from box 2 on that are not due and were already asked this session, while others remain.
export function pickNext(subject, rng = Math.random, day = dayNumber()) {
  const ids = subject.introduced;
  if (subject.missStreak >= 2) {
    const best = Math.max(...ids.map((id) => stepOf(subject, id)));
    const steadiest = ids.filter((id) => stepOf(subject, id) === best);
    const ses = sessionOf(subject, day);
    const fresh = steadiest.filter((id) => !(waitsForDay(subject.items[id]) && !isDue(subject.items[id], day) && ses.waitingAsked.has(id)));
    const id = pickFrom(fresh.length ? fresh : steadiest, subject, rng);
    remember(subject, id, day);
    return { id, easy: true };
  }
  const slot = nextSlot(subject, rng);
  const familiar = familiarPool(subject, day);
  const newer = ids.filter((id) => !isFamiliar(subject, id));
  let pool = slot === 'familiar' ? familiar : newer;
  if (pool.length === 0) pool = slot === 'familiar' ? newer : familiar;
  // Everything left is in box 2 on and already asked this session, or due items beyond the cap waiting for a day: ask any item rather than stall.
  if (pool.length === 0) pool = ids;
  const id = pickFrom(pool, subject, rng);
  remember(subject, id, day);
  return { id, easy: false };
}

// Call once per finished prompt. `misses` counts wrong taps before the right one; `wrong` lists which cards
// they were, so the grown-up view can show what she mixes up.
export function recordPrompt(subject, id, misses, order, { day = dayNumber(), wrong = [] } = {}) {
  const item = subject.items[id];
  for (const [key, value] of Object.entries(newItem())) item[key] ??= value;
  item.seen += 1;
  if (misses === 0) {
    item.right += 1;
    if (item.lastRightDay !== day) {
      item.daysRight += 1;
      item.lastRightDay = day;
    }
    subject.missStreak = 0;
    if (item.box === 0) {
      item.step = Math.min(STEADY, item.step + 1);
      if (item.step === STEADY) { item.box = 1; item.due = day + BOX_GAP[1]; }
    } else if (day >= item.due) {
      item.box += 1;
      item.due = day + (item.box >= BOX_KNOWN ? KNOWN_GAP : BOX_GAP[item.box]);
    }
  } else {
    item.missed += 1;
    // only items of this subject can be mixed up with it (farm cards also include sides and colours)
    for (const other of wrong) {
      if (other === id || !subject.items[other]) continue;
      item.confused[other] = (item.confused[other] ?? 0) + 1;
      // The days a mix-up happened on (the last 14), so the grown-up view can tell a lasting one from a slip.
      const days = (item.confusedOn[other] ??= []);
      if (!days.includes(day)) days.push(day);
      if (days.length > MIXUP_DAYS_KEPT) days.shift();
    }
    if (item.box === 0) {
      item.step = Math.max(MEETING, item.step - 1);
    } else {
      item.box = Math.max(1, item.box - 1);
      item.due = day + BOX_GAP[item.box];
    }
    subject.missStreak += misses;
  }
  item.grown = grownOf(item);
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
// Once the answer is in box 3 or later, the card she most often tapped instead of it is offered again.
export function choicesFor(subject, id, count, rng = Math.random, allowed = () => true) {
  const pool = subject.introduced.filter((x) => x !== id && allowed(x));
  const item = subject.items[id];
  const mixed = item && boxOf(item) >= MIXED_UP_FROM_BOX
    ? pool.filter((x) => item.confused?.[x] > 0).sort((a, b) => item.confused[b] - item.confused[a])[0]
    : undefined;
  const rest = shuffle(pool.filter((x) => x !== mixed), rng);
  const others = (mixed === undefined ? rest : [mixed, ...rest]).slice(0, count - 1);
  return shuffle([id, ...others], rng);
}
