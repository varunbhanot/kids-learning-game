import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './style.css';
import './look.js';
import { applySpotRow } from './ui/spotrow.js';
import { createWorld } from './world/world.js';
import { JOLLY_ORDER, ABC_ORDER, FIRST_SOUND_WORDS, BLEND_WORDS } from './data/phonics.js';
import { t } from './data/strings.js';
import { stickerName, stickerOptions } from './data/stickers.js';
import { pickNext, recordPrompt, choicesFor, daysRightCount, beginSession, grownOf, BLOOM } from './engine/adaptive.js';
import { islandGrowth } from './engine/garden.js';
import { spotView } from './engine/overview.js';
import { createRound, tap } from './engine/round.js';
import { loadProgress, saveProgress, subjectOf, countPrompt, freshProgress, clearProgress, addPlayTime } from './engine/progress.js';
import { SPOTS, openSpots, spotOfSubject, suggestSpot, spotById } from './engine/spots.js';
import { learningMap } from './engine/learningmap.js';
import { homeIdea, missionFor } from './engine/home.js';
import { MISSION_LEAD } from './data/home.js';
import { dayNumber } from './engine/adaptive.js';
import { loadSettings, saveSettings } from './engine/settings.js';
import { createWindDown, markPlaying, checkAtRoundEnd } from './engine/winddown.js';
import { say, stopSpeaking, spoken, playedClips, canSpeak, findVoice, manifestReady } from './audio/voice.js';
import { soundLine } from './audio/lines.js';
import { phrase, pictureWord } from './data/variety.js';
import { listClipKeys } from './audio/clips.js';
import { mountTrace } from './activities/trace.js';
import { FARM_MENU, buildFarmPrompt } from './activities/farm.js';
import { farmOrder } from './engine/numeracy.js';
import { RAINBOW_MENU, RAINBOW_KINDS, buildRainbowPrompt, rainbowOpen } from './activities/rainbow.js';
import { GAMES, LANGS, ORDERS, GAME_LABEL, subjectName, showItem } from './data/rainbow.js';
import { openParent } from './ui/parent.js';
import { registerOffline } from './pwa.js';
import { AKSHAR_ORDER } from './data/akshar.js';
import { POND_KINDS, POND_RUNG_KINDS, pondPrompt, pondOpen, joinWords, matraWords } from './activities/pond.js';
import { GARDEN_RUNG_KINDS, gardenRungPrompt } from './activities/garden.js';
import { pickKind, woodsPrompt } from './activities/woods.js';
import { WOODS_KINDS, WOODS_TOPICS, WOODS_KIND_NAMES, WOODS_LANGS, woodsSubject, parseWoodsSubject, topicOf, kindOrder, skillName } from './data/woods.js';
import { RUNGS, rungsOf, rungByKind, rungOrder, rungOpen, rungVisible, openRungs, unannounced } from './engine/ladder.js';

registerOffline();

// The browser journey may open the planned spots (?hooks=1&open=story,art) to see the room they take on the island.
const forcedOpen = new Set((new URLSearchParams(location.search).has('hooks') ? new URLSearchParams(location.search).get('open') ?? '' : '').split(',').filter(Boolean));
const spots = SPOTS.map((s) => ({ ...s, open: s.open || forcedOpen.has(s.id) }));

const $ = (id) => document.getElementById(id);
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const BLEND_UNLOCK_STEADY = 12;

let settings = loadSettings();
let progress = loadProgress();
beginSession();
const wind = createWindDown();
const world = createWorld($('scene'));
let clipKeys = new Set();
const refreshClips = async () => { clipKeys = new Set(await listClipKeys()); };
refreshClips();

// Hindi needs a Hindi voice or the shipped Hindi clips; without either Mithu speaks English so she hears every prompt.
// In Akshar Pond Mithu speaks Hindi whenever she can; the parent setting covers the rest.
const isPondKind = (k) => POND_KINDS.includes(k) || POND_RUNG_KINDS.includes(k);
const inPond = () => screen === 'pond' || screen.startsWith('activity:') && isPondKind(screen.slice(9));
const lang = () => ((settings.language === 'hi' || inPond()) && canSpeak('hi') ? 'hi' : 'en');
const tx = () => t(lang());
// Her name is the one thing the device voice says inside a Sarvam line; the words around it are clips.
function named(lead, tail, whole) {
  const L = lang();
  return settings.name
    ? [{ text: tx()[lead], lang: L }, { text: settings.name, lang: findVoice(L) ? L : 'en', device: true }, { text: tx()[tail], lang: L }]
    : [{ text: tx()[whole](''), lang: L }];
}
const order = () => (settings.order === 'abc' ? ABC_ORDER : JOLLY_ORDER);
const phonics = () => subjectOf(progress, 'phonics', order());
const persist = () => saveProgress(progress);

// The island grows with what she has learned. A new bloom is pointed out at most once a session, when she is back on the island.
let newBloom = false;
let bloomPointedOut = false;
let pointedOutTimes = 0; // read by the browser journey only
const showGrowth = (opts) => world.setGrowth(islandGrowth(progress, { letters: order(), numberCap: settings.numberCap }), opts);
function pointOutBloom(id) {
  if (!newBloom || bloomPointedOut) return;
  newBloom = false;
  bloomPointedOut = true;
  suggestedThisSession = true; // the cheer is this session's one island line, so no suggestion starts under it
  setTimeout(() => {
    if (!alive(id) || screen !== 'island' || wind.asleep) return;
    pointedOutTimes += 1;
    world.cheer(3);
    talk([{ text: phr('cheer'), lang: lang() }]);
  }, 1800);
}
const phr = (key) => phrase(lang(), key);
const ladderCtx = () => ({ progress, cap: settings.numberCap });
const setWordBar = (text) => {
  if (!text) return hide('wordbar');
  $('wordbar').textContent = text;
  $('wordbar').classList.toggle('long', [...text].length > 9);
  show('wordbar');
};

// ---- screen state -------------------------------------------------------
let screen = 'island';
let run = 0; // bumped on every navigation so late async steps stop themselves
let busy = false; // a prompt is open or being wrapped up
let current = null; // { round, parts, kind, locked }
let traceHandle = null;
let activitySpot = 'garden'; // which spot's menu Back returns to
const alive = (id) => id === run;

function hide(...ids) { ids.forEach((i) => $(i).classList.add('hidden')); }
function show(...ids) { ids.forEach((i) => $(i).classList.remove('hidden')); }

function talk(parts) {
  return say(parts, { onStart: () => world.setTalking(true), onEnd: () => world.setTalking(false) });
}

function leave() {
  savePlayTime();
  run++;
  busy = false;
  current = null;
  traceHandle?.stop();
  traceHandle = null;
  stopSpeaking();
  world.setTalking(false);
  world.glowSpot(null);
  world.clearStage();
  hide('menu', 'trace', 'sticker', 'say', 'back', 'home', 'spots', 'wordbar', 'book', 'bookview');
}

const pick = (label, icon, id, cls = '') => `<button class="pick ${cls}" id="${id}" aria-label="${label}"><span class="icon">${icon}</span><span class="lb">${label}</span></button>`;

function showIsland() {
  leave();
  screen = 'island';
  if (wind.asleep) return showSleep();
  world.flyTo('island');
  showGrowth({ delay: 1.2 });
  pointOutBloom(run);
  const open = openSpots(spots);
  open.forEach((sp) => world.addPlace(sp));
  $('spots').innerHTML = open.map((sp) => pick(sp.name, sp.icon, `spot-${sp.id}`)).join('');
  open.forEach((sp) => { $(`spot-${sp.id}`).onclick = () => goSpot(sp.id); });
  layoutSpots();
  show('spots', 'book');
  if (greeted) islandTalk();
}

// Once a session Mithu names one spot and it glows; she still picks. A rung waking uses up that session's one
// line, and so does a bloom she is pointed to, so she never hears two things at once on the island.
let suggestedThisSession = false;
// The grown-up corner is open: the line waits for it to close, so the glow is seen and the session's one line is not spent unseen.
let cornerOpen = false;
async function suggestOnce() {
  if (suggestedThisSession || cornerOpen || screen !== 'island' || wind.asleep) return;
  const id = suggestSpot({ progress, settings, day: dayNumber(), spots });
  if (!id) return;
  suggestedThisSession = true;
  suggestedSpot = id;
  $(`spot-${id}`)?.classList.add('suggested');
  world.glowSpot(id);
  await talk([{ text: tx().suggest[id], lang: lang() }]);
}
let suggestedSpot = null; // read by the browser journey only
const islandTalk = async () => { if (!(await announceWoke())) await suggestOnce(); };

// When the next rung of a play spot opens, Mithu says so once on the island, one line for each spot that woke.
// She does not send her anywhere: she still chooses where to play.
async function announceWoke() {
  if (screen !== 'island' || wind.asleep) return false;
  const fresh = unannounced(ladderCtx());
  // Rainbow Hill's colour hunt wakes by the same rule, once for each language she hears.
  const hunt = `rainbow:hunt:${lang()}`;
  const huntWoke = !progress.woke[hunt] && rainbowOpen('hunt', { name: progress.subjects[subjectName('name', lang())] });
  if (!fresh.length && !huntWoke) return false;
  suggestedThisSession = true;
  fresh.forEach((r) => { progress.woke[r.kind] = true; });
  if (huntWoke) progress.woke[hunt] = true;
  persist();
  await talk([...new Set([...fresh.map((r) => r.spot), ...(huntWoke ? ['rainbow'] : [])])].map((spot) => ({ text: tx().woke[spot], lang: lang() })));
  return true;
}

const layoutSpots = () => applySpotRow($('spots'), $('spots').children.length, innerWidth, innerHeight);
addEventListener('resize', layoutSpots);

function goSpot(name) {
  if (wind.asleep) return showSleep();
  if (name === 'garden') return showGardenMenu();
  if (name === 'farm') return showFarmMenu();
  if (name === 'pond') return showPondMenu();
  if (name === 'woods') return showWoodsMenu();
  if (name === 'rainbow') return showRainbowMenu();
  leave();
  screen = name;
  world.flyTo(name);
  show('home');
  talk([{ text: tx().friendSleeping, lang: lang() }]);
}
// The spot a screen belongs to, for counting her time there ('' on the island and while asleep).
// Only a place on the registry is play: the sticker book and the sleep screen are not.
const spotOfScreen = () => { const id = screen.startsWith('activity:') ? activitySpot : screen; return spotById(id) ? id : ''; };

function gardenOpen() {
  return { blend: daysRightCount(phonics(), 2) >= BLEND_UNLOCK_STEADY && blendEligible().length >= 3 };
}

function showGardenMenu() {
  leave();
  screen = 'garden';
  activitySpot = 'garden';
  world.flyTo('garden');
  const open = gardenOpen();
  $('menu').classList.remove('farm', 'many');
  const doors = rungDoors('garden');
  $('menu').innerHTML =
    pick('Pop the sound', '🌼', 'act-pop') + pick('I spy', '🔎', 'act-ispy') +
    pick('Blend train', open.blend ? '🚂' : '🌱', 'act-blend', open.blend ? '' : 'asleep') + pick('Trace', '✏️', 'act-trace') + doors.html;
  $('act-pop').onclick = () => startActivity('pop');
  $('act-ispy').onclick = () => startActivity('ispy');
  $('act-blend').onclick = () => (open.blend ? startActivity('blend') : talk([{ text: tx().friendSleeping, lang: lang() }]));
  $('act-trace').onclick = () => startActivity('trace');
  doors.wire();
  show('menu', 'home');
  talk([{ text: tx().gardenWelcome, lang: lang() }]);
}

function showFarmMenu() {
  leave();
  screen = 'farm';
  activitySpot = 'farm';
  world.flyTo('farm');
  $('menu').classList.add('farm');
  const doors = rungDoors('farm');
  $('menu').classList.toggle('many', FARM_MENU.length + doors.count > 7);
  $('menu').innerHTML = FARM_MENU.map((m) => pick(m.label, m.icon, `farm-${m.kind}`)).join('') + doors.html;
  FARM_MENU.forEach((m) => { $(`farm-${m.kind}`).onclick = () => startActivity(`farm-${m.kind}`); });
  doors.wire();
  show('menu', 'home');
  talk([{ text: tx().farm.welcome, lang: lang() }]);
}

function showPondMenu() {
  leave();
  screen = 'pond';
  activitySpot = 'pond';
  world.flyTo('pond');
  $('menu').classList.remove('farm', 'many');
  const doors = rungDoors('pond');
  const open = pondOpen(progress);
  const door = (label, icon, id, isOpen) => pick(label, isOpen ? icon : '🌱', id, isOpen ? '' : 'asleep');
  $('menu').innerHTML =
    pick('Catch the letter', '🪷', 'act-catch') + pick('First sound', '🔎', 'act-first') +
    door('Join letters', '🔗', 'act-join', open.join) + door('Aa words', '📖', 'act-matra', open.matra) +
    pick('Trace', '✏️', 'act-htrace') + doors.html;
  $('act-catch').onclick = () => startActivity('catch');
  $('act-first').onclick = () => startActivity('first');
  $('act-join').onclick = () => (open.join ? startActivity('join') : talk([{ text: tx().friendSleeping, lang: lang() }]));
  $('act-matra').onclick = () => (open.matra ? startActivity('matra') : talk([{ text: tx().friendSleeping, lang: lang() }]));
  $('act-htrace').onclick = () => startActivity('htrace');
  doors.wire();
  show('menu', 'home');
  talk([{ text: tx().pondWelcome, lang: lang() }]);
}

// Wonder Woods: one door for each topic; each asks its kinds of question in turn.
function showWoodsMenu() {
  leave();
  screen = 'woods';
  activitySpot = 'woods';
  world.flyTo('woods');
  $('menu').classList.add('farm');
  $('menu').classList.remove('many');
  $('menu').innerHTML = WOODS_TOPICS.map((tp) => pick(tp.label, tp.icon, `woods-${tp.id}`)).join('');
  WOODS_TOPICS.forEach((tp) => { $(`woods-${tp.id}`).onclick = () => startActivity(`woods-${tp.id}`); });
  show('menu', 'home');
  talk([{ text: tx().woodsWelcome, lang: lang() }]);
}

// Rainbow Hill: four games open from the start; the colour hunt is a door that wakes once the colour names are steady.
// Every skill is tracked apart in each language, so the subjects here are the ones of the language Mithu speaks now.
const rainbowSubs = (kinds = RAINBOW_KINDS, L = lang()) => ({
  name: progress.subjects[subjectName('name', L)],
  ...Object.fromEntries(kinds.map((k) => [k, subjectOf(progress, subjectName(k, L), ORDERS[k])])),
});
function showRainbowMenu() {
  leave();
  screen = 'rainbow';
  activitySpot = 'rainbow';
  world.flyTo('rainbow');
  $('menu').classList.remove('farm', 'many');
  const subs = rainbowSubs([]);
  const doors = RAINBOW_MENU.filter((m) => !m.door || rainbowOpen(m.kind, subs) || (subs.name?.completed ?? 0) > 0)
    .map((m) => ({ m, open: rainbowOpen(m.kind, subs) }));
  $('menu').innerHTML = doors.map(({ m, open }) => pick(m.label, open ? m.icon : '🌱', `rainbow-${m.kind}`, open ? '' : 'asleep')).join('');
  doors.forEach(({ m, open }) => {
    $(`rainbow-${m.kind}`).onclick = () => (open ? startActivity(`rainbow-${m.kind}`) : talk([{ text: tx().friendSleeping, lang: lang() }]));
  });
  show('menu', 'home');
  talk([{ text: tx().rainbow.welcome, lang: lang() }]);
}

// The rungs of a play spot as menu doors: open ones play, and the next one shows asleep (🌱) once she has begun the one before.
function rungDoors(spot) {
  const ctx = ladderCtx();
  const doors = rungsOf(spot).filter((r) => rungVisible(r, ctx)).map((r) => ({ r, open: rungOpen(r, ctx) }));
  const html = doors.map(({ r, open }) => pick(r.label, open ? r.icon : '🌱', `rung-${r.kind}`, open ? '' : 'asleep')).join('');
  const wire = () => doors.forEach(({ r, open }) => {
    $(`rung-${r.kind}`).onclick = () => (open ? startActivity(spot === 'farm' ? `farm-${r.kind}` : r.kind) : talk([{ text: tx().friendSleeping, lang: lang() }]));
  });
  return { html, wire, count: doors.length };
}

// ---- activities ---------------------------------------------------------
function blendEligible(sub = phonics()) {
  const met = new Set(sub.introduced);
  return BLEND_WORDS.filter((w) => [...w.word].every((l) => met.has(l))).map((w) => w.word);
}

// "s, as in sun": letter and word go to the English voice, the joining word to the Hindi one.
function soundParts(letter) {
  const { word } = pictureWord(letter);
  if (clipKeys.has(letter)) return [{ clip: letter, fallback: soundLine(letter, word) }];
  if (lang() === 'hi') return [{ text: letter, lang: 'en' }, { text: t('hi').soundJoin, lang: 'hi' }, { text: word, lang: 'en' }];
  return [{ text: soundLine(letter, word), lang: 'en' }];
}
const letterPart = (letter) => (clipKeys.has(letter) ? { clip: letter, fallback: letter } : { text: letter, lang: 'en' });

function startActivity(kind) {
  if (wind.asleep) return showSleep();
  leave();
  screen = `activity:${kind}`;
  activitySpot = kind.startsWith('farm-') ? 'farm' : kind.startsWith('woods-') ? 'woods' : kind.startsWith('rainbow-') ? 'rainbow' : isPondKind(kind) ? 'pond' : 'garden'; // garden rungs and the garden games share the garden
  $('back').textContent = { farm: '🐇', pond: '🪷', garden: '🌼', woods: '🌳', rainbow: '🌈' }[activitySpot];
  $('back').setAttribute('aria-label', `Back to the ${activitySpot}`);
  markPlaying(wind);
  show('home', 'back', 'say');
  nextPrompt(kind, run);
}

async function nextPondPrompt(activity, id) {
  if (!alive(id)) return;
  busy = true;
  const p = pondPrompt(activity, {
    akshar: subjectInfo('akshar').sub,
    join: activity === 'join' ? subjectInfo('join').sub : null,
    matra: activity === 'matra' ? subjectInfo('matra').sub : null,
    rung: rungByKind(activity) ? subjectInfo(`rung:${activity}`).sub : null,
    hi: canSpeak('hi'),
    clips: clipKeys,
  });
  setWordBar(p.wordBar);
  if (p.kind === 'htrace') {
    screen = 'activity:htrace';
    current = { kind: p.kind, activity, target: p.target, locked: false, parts: p.parts, subjectName: p.subjectName };
    show('trace');
    traceHandle = mountTrace($('trace'), p.target, () => onTraceDone(id, p.target));
    await talk(p.parts);
    return;
  }
  current = { kind: p.kind, activity, round: createRound(p.target, p.cards.map((c) => c.id)), parts: p.parts, locked: true, target: p.target, subjectName: p.subjectName, wordBar: p.wordBar ?? null, afterWord: p.afterWord ?? null };
  world.showCards(p.cards);
  await talk(p.parts);
  if (alive(id) && current) current.locked = false;
}

// The kind asked last in this topic, so a topic with several kinds does not repeat one while another waits.
let lastWoodsKind = null;
async function nextWoodsPrompt(topicId, id) {
  busy = true;
  const L = lang();
  const kind = pickKind(topicOf(topicId), { progress, lang: L, day: dayNumber(), last: lastWoodsKind });
  lastWoodsKind = kind;
  const p = woodsPrompt(kind, { sub: subjectInfo(woodsSubject(kind, L)).sub, lang: L, w: innerWidth, h: innerHeight });
  current = { kind, activity: `woods-${topicId}`, round: createRound(p.target, p.optionIds), parts: p.parts, locked: true, target: p.target, subjectName: p.subjectName };
  world.showCards(p.cards);
  await talk(p.parts);
  if (alive(id) && current) current.locked = false;
}

async function nextGardenRungPrompt(kind, id) {
  busy = true;
  const p = gardenRungPrompt(kind, { sub: subjectInfo(`rung:${kind}`).sub, lang: lang() });
  setWordBar(p.wordBar);
  current = { kind, activity: kind, round: createRound(p.target, p.cards.map((c) => c.id)), parts: p.parts, locked: true, target: p.target, subjectName: p.subjectName, wordBar: p.wordBar ?? null, afterWord: p.afterWord ?? null };
  world.showCards(p.cards);
  await talk(p.parts);
  if (alive(id) && current) current.locked = false;
}

async function nextPrompt(activity, id) {
  if (!alive(id)) return;
  if (activity.startsWith('farm-')) return nextFarmPrompt(activity.slice(5), id);
  if (activity.startsWith('rainbow-')) return nextRainbowPrompt(activity.slice(8), id);
  if (isPondKind(activity)) return nextPondPrompt(activity, id);
  if (activity.startsWith('woods-')) return nextWoodsPrompt(activity.slice(6), id);
  if (GARDEN_RUNG_KINDS.includes(activity)) return nextGardenRungPrompt(activity, id);
  let kind = activity;
  busy = true;
  const sub = phonics();
  let target, parts, cards, subjectName = 'phonics';
  let wordAfter = false;
  const next = pickNext(sub);
  target = next.id;
  if (kind === 'ispy' && !FIRST_SOUND_WORDS[target]) kind = 'pop'; // x has no picture word
  if (kind === 'pop') {
    const ids = choicesFor(sub, target, 3);
    cards = ids.map((l, i) => ({ id: l, text: l, petal: PETALS[i % PETALS.length] }));
    parts = [{ text: phr('popAsk'), lang: lang() }, ...soundParts(target)];
  } else if (kind === 'ispy') {
    const ids = choicesFor(sub, target, 3, Math.random, (l) => FIRST_SOUND_WORDS[l]);
    cards = ids.map((l, i) => ({ id: l, icon: pictureWord(l).icon, petal: PETALS[i % PETALS.length] }));
    parts = [{ text: phr('ispyAsk'), lang: lang() }, letterPart(target)];
  } else if (kind === 'blend') {
    const s = subjectInfo('blend').sub;
    subjectName = 'blend';
    target = pickNext(s).id;
    const ids = choicesFor(s, target, 3);
    cards = ids.map((w, i) => ({ id: w, icon: BLEND_WORDS.find((b) => b.word === w).icon, petal: PETALS[i % PETALS.length] }));
    // Say the word first only until every one of its sounds is recorded, so blending is real
    // once a grown-up has recorded them; the word is then named after her right tap.
    const recorded = [...target].every((l) => clipKeys.has(l));
    wordAfter = recorded;
    parts = [...[...target].map(letterPart), ...(recorded ? [] : [{ text: target, lang: 'en' }]), { text: phr('blendTail'), lang: lang() }];
  } else {
    const letter = target;
    screen = 'activity:trace';
    parts = [{ text: phr('traceAsk'), lang: lang() }, ...soundParts(letter)];
    current = { kind, activity, target: letter, locked: false, parts, subjectName };
    $('trace').classList.remove('hidden');
    traceHandle = mountTrace($('trace'), letter, () => onTraceDone(id, letter));
    await talk(parts);
    return;
  }
  current = { kind, activity, round: createRound(target, cards.map((c) => c.id)), parts, locked: true, target, subjectName, wordAfter };
  world.showCards(cards);
  await talk(parts);
  if (alive(id) && current) current.locked = false;
}


const farmSubject = (kind) => subjectOf(progress, `farm:${kind}`, farmOrder(kind, settings.numberCap));

async function nextFarmPrompt(kind, id) {
  busy = true;
  const spec = buildFarmPrompt(kind, farmSubject(kind), { lang: lang(), T: tx(), cap: settings.numberCap, w: innerWidth, h: innerHeight });
  current = { ...spec, kind, activity: `farm-${kind}`, subjectName: `farm:${kind}`, locked: true };
  setWordBar(spec.wordBar);
  world.showCards(spec.cards);
  for (const step of spec.script) {
    if (!alive(id)) return;
    if (step.say) await talk(step.say);
    if (step.add) world.addCards(step.add);
    if (step.away) { world.flyAway(step.away); await new Promise((r) => setTimeout(r, 1300)); }
  }
  if (alive(id) && current) current.locked = false;
}

async function nextRainbowPrompt(kind, id) {
  busy = true;
  const L = lang();
  const spec = buildRainbowPrompt(kind, { lang: L, subs: rainbowSubs([kind], L), w: innerWidth, h: innerHeight });
  current = { ...spec, kind, activity: `rainbow-${kind}`, subjectName: subjectName(kind, L), locked: true };
  world.showCards(spec.cards);
  for (const step of spec.script) {
    if (!alive(id)) return;
    if (step.say) await talk(step.say);
  }
  if (alive(id) && current) current.locked = false;
}

// What the grown-up corner shows per play spot; built from her saved progress, never drawn on her screens.
const FARM_LABELS = { feed: 'counting', numeral: 'numerals', compare: 'more or less', add: 'adding', take: 'taking away', pattern: 'patterns', shape: 'shapes' };
// Every subject the corner reports on, with what the grown-up view needs; one list feeds both "What she knows"
// (grouped by play spot) and the learning map (grouped by NEP goal).
// Read-only: the corner builds the overview and then the map, so nothing here may create a subject she has not played
// (blendEligible's default would create the Sound Garden's, so it is given the saved one).
function subjectParts() {
  const part = (subject, label, order, show) => ({ subject, label, sub: progress.subjects[subject], order, show });
  const rungs = (spot) => rungsOf(spot).filter((r) => progress.subjects[r.subject]).map((r) => part(r.subject, r.label.toLowerCase(), rungOrder(r, ladderCtx()), String));
  return {
    garden: [part('phonics', 'sounds', order()), part('blend', 'blend words', blendEligible(progress.subjects.phonics ?? { introduced: [] })), ...rungs('garden')],
    pond: [part('akshar', 'aksharas', AKSHAR_ORDER), part('join', 'two-letter words', joinWords(progress).map((w) => w.word)), part('matra', 'आ words', matraWords(progress).map((w) => w.word)), ...rungs('pond')],
    // Only the kinds she has met, in the language she met them in: each language is tracked on its own.
    woods: WOODS_KIND_NAMES.flatMap((kind) => WOODS_LANGS.filter((l) => progress.subjects[woodsSubject(kind, l)])
      .map((l) => part(woodsSubject(kind, l), `${WOODS_KINDS[kind].label}, ${l === 'hi' ? 'Hindi' : 'English'}`, kindOrder(kind), (x) => skillName(kind, x)))),
    rainbow: rainbowCornerParts(),
    farm: [...Object.entries(FARM_LABELS).map(([kind, label]) => part(`farm:${kind}`, label, farmOrder(kind, settings.numberCap))), ...rungs('farm')],
  };
}
// Each skill of Rainbow Hill she has played, per language, plus the colour names in the language she hears now.
function rainbowCornerParts() {
  const now = lang();
  return LANGS.flatMap((L) => GAMES.map((g) => ({ g, L })))
    .filter(({ g, L }) => progress.subjects[subjectName(g, L)] || (g === 'name' && L === now))
    .map(({ g, L }) => ({ subject: subjectName(g, L), label: `${GAME_LABEL[g]}${L === 'hi' ? ' in Hindi' : ' in English'}`, sub: progress.subjects[subjectName(g, L)], order: ORDERS[g], show: showItem(g, L) }));
}
function grownUpOverview() {
  const parts = subjectParts();
  return openSpots(spots).filter((sp) => parts[sp.id]).map((sp) => ({ title: sp.name, view: spotView(parts[sp.id]) }));
}
const grownUpMap = () => learningMap({ parts: Object.values(subjectParts()).flat(), progress, day: dayNumber(), spots });
const grownUpHome = () => ({ idea: homeIdea(progress, dayNumber(), spots).text, mission: missionFor(dayNumber()).en, spots: openSpots(spots) });

// `token` and `alive` let a round's own later steps (the next thing to sort) stop themselves once she has left.
const farmApi = { world, say: (parts) => talk(parts), succeed: (misses, lead) => succeed(misses, lead), token: () => run, alive };

async function onTraceDone(id, letter) {
  if (!alive(id) || !current || current.locked) return;
  current.locked = true;
  world.cheer(8);
  await talk([{ text: phr('cheer'), lang: lang() }]);
  world.cheer(0.6);
  await finishPrompt(id);
}

// Finish: save, maybe a sticker, maybe sunset, then the next prompt.
function subjectInfo(name) {
  if (name.startsWith('rung:')) {
    const ids = rungOrder(rungByKind(name.slice(5)), ladderCtx());
    return { sub: subjectOf(progress, name, ids), ids };
  }
  if (name === 'blend') { const ids = blendEligible(); return { sub: subjectOf(progress, 'blend', ids), ids }; }
  if (name.startsWith('rainbow:')) {
    const game = name.split(':')[1];
    return { sub: subjectOf(progress, name, ORDERS[game]), ids: ORDERS[game] };
  }
  if (name.startsWith('farm:')) { const kind = name.slice(5); return { sub: farmSubject(kind), ids: farmOrder(kind, settings.numberCap) }; }
  const w = parseWoodsSubject(name);
  if (w) { const ids = kindOrder(w.kind); return { sub: subjectOf(progress, name, ids), ids }; }
  if (name === 'akshar') return { sub: subjectOf(progress, 'akshar', AKSHAR_ORDER), ids: AKSHAR_ORDER };
  if (name === 'join' || name === 'matra') {
    const ids = (name === 'join' ? joinWords(progress) : matraWords(progress)).map((w) => w.word);
    return { sub: subjectOf(progress, name, ids), ids };
  }
  return { sub: phonics(), ids: order() };
}
function recordAnswer(subject, target, misses, wrong = []) {
  const { sub, ids } = subjectInfo(subject);
  const before = grownOf(sub.items[target]);
  recordPrompt(sub, target, misses, ids, { wrong });
  if (before < BLOOM && grownOf(sub.items[target]) === BLOOM) newBloom = true;
  persist();
}

async function finishPrompt(id) {
  if (!alive(id)) return;
  const kind = current.activity;
  const sticker = countPrompt(progress);
  persist();
  if (sticker) await chooseSticker(id);
  if (!alive(id)) return;
  traceHandle?.stop();
  traceHandle = null;
  hide('trace');
  world.clearStage();
  busy = false;
  current = null;
  if (checkAtRoundEnd(wind, settings.playMinutes)) return sunset();
  nextPrompt(kind, id);
}

// A right answer: credit is recorded at once, so leaving during the cheer does not lose it.
function succeed(misses, lead = []) {
  const id = run;
  current.locked = true;
  recordAnswer(current.subjectName, current.subjectId ?? current.target, misses, current.round?.wrongIds ?? current.wrongIds);
  const cheer = [...lead, { text: phr('cheer'), lang: lang() }];
  if (current.wordAfter) cheer.unshift({ text: current.target, lang: 'en' });
  if (current.afterWord) cheer.unshift(current.afterWord);
  world.cheer(8);
  talk(cheer).then(() => { world.cheer(0.6); return finishPrompt(id); });
}

function onCard(cardId) {
  if (!current || current.locked) return;
  if (current.tap) return void current.tap(cardId, farmApi);
  if (!current.round) return;
  const r = tap(current.round, cardId);
  if (r.result === 'right') {
    world.bloom(cardId);
    succeed(r.misses);
  } else if (r.result === 'miss') {
    world.wiggle(cardId);
    const parts = [{ text: phr('tryAgain'), lang: lang() }, ...current.parts];
    if (r.glow) {
      world.glow(current.target);
      parts.push({ text: phr('glow'), lang: lang() });
    }
    talk(parts);
  }
}

async function chooseSticker(id) {
  const options = stickerOptions(progress.stickers);
  $('sticker').innerHTML = `<div class="stickers" data-testid="stickers">${options.map((s) => `<button class="pick" data-sticker="${s}" aria-label="Sticker ${stickerName(s, 'en')}"><span class="icon"><span class="em">${s}</span></span></button>`).join('')}</div>`;
  show('sticker');
  const done = new Promise((resolve) => {
    $('sticker').querySelectorAll('button').forEach((b) => { b.onclick = () => resolve(b.dataset.sticker); });
  });
  talk([{ text: tx().stickerAsk, lang: lang() }]);
  const chosen = await done;
  hide('sticker');
  if (!alive(id)) return;
  progress.stickers.push(chosen);
  world.addSticker(chosen, progress.stickers.length - 1);
  persist();
  await talk([{ text: stickerName(chosen, lang()), lang: lang() }, { text: tx().stickerPlaced, lang: lang() }]);
}

// ---- sticker book ---------------------------------------------------------
// Every saved sticker, newest first: no counts and no empty places. A tap wiggles it and Mithu names it.
function openBook() {
  if (screen !== 'island' || wind.asleep) return;
  // Island-only lines (a woke rung, a bloom's cheer) check for the island screen, so the book must not count as it.
  screen = 'book';
  hide('spots', 'book');
  const tiles = progress.stickers.map((s, i) => ({ s, i })).reverse()
    .map(({ s, i }) => `<button class="tile" data-sticker="${s}" data-index="${i}" aria-label="${stickerName(s, 'en')}"><span class="em">${s}</span></button>`).join('');
  $('bookview').innerHTML = `<button id="book-close" class="round big" aria-label="Back to the island">🏝️</button><div class="shelf" data-testid="book">${tiles}</div>`;
  show('bookview');
  $('book-close').onclick = showIsland;
  $('bookview').querySelectorAll('.tile').forEach((b) => {
    b.onclick = () => {
      b.classList.remove('wiggle');
      void b.offsetWidth;
      b.classList.add('wiggle');
      talk([{ text: stickerName(b.dataset.sticker, lang()), lang: lang() }]);
    };
  });
}
$('book').onclick = openBook;

// ---- sunset -------------------------------------------------------------
function sunset() {
  leave();
  screen = 'sleep';
  world.setNight(true);
  showSleep(true);
}
function showSleep(speak = false) {
  world.setNight(true);
  $('sleep').innerHTML = '<div class="moon" role="img" aria-label="Goodnight">🌙</div><div class="moon">💤</div>';
  show('sleep');
  hide('spots', 'menu', 'home', 'back', 'say', 'book', 'bookview');
  if (speak) talk([...named('sunsetLead', 'sunsetTail', 'sunset'), ...missionParts()]);
}
// The goodnight mission: one small thing for tonight, said after goodnight, never checked. The corner shows the same one.
function missionParts() {
  if (!settings.missions) return [];
  const L = lang();
  return [{ text: MISSION_LEAD[L], lang: L }, { text: missionFor(dayNumber())[L], lang: L }];
}
function wake() {
  beginSession();
  bloomPointedOut = false;
  suggestedThisSession = false;
  wind.asleep = false;
  wind.startedAt = null;
  world.setNight(false);
  hide('sleep');
}
// Minutes in each play spot, for the learning map. A tick counts only within IDLE_MS of her last tap and never while
// the grown-up corner is open, so a tablet left on a spot menu adds nothing. The save is written about once a
// minute and when she leaves the spot, not on every tick.
const IDLE_MS = 90_000;
let lastTick = Date.now();
let lastTap = 0;
let playUnsaved = false;
document.addEventListener('pointerdown', () => { lastTap = Date.now(); }, true);
const savePlayTime = () => { if (playUnsaved) { playUnsaved = false; persist(); } };
setInterval(() => {
  const now = Date.now();
  const spot = spotOfScreen();
  if (spot && !cornerOpen && !wind.asleep && document.visibilityState !== 'hidden' && now - lastTap < IDLE_MS) {
    addPlayTime(progress, spot, (now - lastTick) / 1000, dayNumber());
    playUnsaved = true;
  }
  lastTick = now;
}, 2000);
setInterval(savePlayTime, 60_000);
setInterval(() => {
  if (!busy && !wind.asleep && screen !== 'sleep' && checkAtRoundEnd(wind, settings.playMinutes)) sunset();
}, 2000);

// ---- input --------------------------------------------------------------
let greeted = false;
function greetOnce() {
  if (greeted) return;
  greeted = true;
  if (screen === 'island' && !wind.asleep) talk(named('helloLead', 'helloTail', 'hello')).then(islandTalk);
}
$('scene').addEventListener('pointerdown', (e) => {
  greetOnce();
  const hit = world.pick(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.card) onCard(hit.card);
  else if (hit.mithu) repeat();
  else if (hit.spot && screen === 'island') goSpot(hit.spot);
});
document.addEventListener('pointerdown', greetOnce, { once: true });
function repeat() {
  if (current) talk(current.parts);
  else if (screen === 'island' && !wind.asleep) talk(named('helloLead', 'helloTail', 'hello'));
}
$('say').onclick = repeat;
$('home').onclick = showIsland;
$('back').onclick = () => (activitySpot === 'farm' ? showFarmMenu() : activitySpot === 'pond' ? showPondMenu() : activitySpot === 'woods' ? showWoodsMenu() : activitySpot === 'rainbow' ? showRainbowMenu() : showGardenMenu());
$('grownup').onclick = () => {
  cornerOpen = true;
  stopSpeaking();
  openParent($('parent'), {
    settings,
    progress,
    overview: grownUpOverview,
    learningMap: grownUpMap,
    home: grownUpHome,
    today: dayNumber,
    setSettings: (next) => {
      // A focus the grown-up has just chosen is worth one fresh line, even if Mithu already suggested a spot this session.
      if ('focus' in next) { suggestedThisSession = false; suggestedSpot = null; }
      settings = { ...settings, ...next }; saveSettings(settings); },
    wake: () => { wake(); },
    reset: () => { clearProgress(); Object.assign(progress, freshProgress()); world.clearStickers(); newBloom = false; showGrowth({ instant: true }); },
    onClose: async () => { cornerOpen = false; await refreshClips(); if (wind.asleep) showSleep(); else showIsland(); },
  });
};

// ---- start --------------------------------------------------------------
progress.stickers.forEach((s, i) => world.addSticker(s, i));
showGrowth({ instant: true });
Promise.all([document.fonts.load('700 40px Andika'), document.fonts.load('700 40px "Noto Sans Devanagari"')]).then(() => manifestReady).finally(showIsland);

if (new URLSearchParams(location.search).has('hooks')) {
  // Read-only view for the browser journey; no way to answer for her.
  window.__mithu = {
    state: () => ({ screen, busy, asleep: wind.asleep, target: current?.target ?? null, options: current?.round?.optionIds ?? null, misses: current?.round?.misses ?? 0, kind: current?.kind ?? null, word: current?.wordBar ?? null, stickers: progress.stickers.length, sinceSticker: progress.sinceSticker, locked: current?.locked ?? null, introduced: progress.subjects.phonics?.introduced ?? [], pointedOut: pointedOutTimes, growth: islandGrowth(progress, { letters: order(), numberCap: settings.numberCap }), aksharIntroduced: progress.subjects.akshar?.introduced ?? [], farm: current?.view?.() ?? null, woke: { ...progress.woke }, suggested: suggestedSpot, spotButtons: [...$('spots').children].map((b) => b.id), played: JSON.parse(JSON.stringify(progress.played ?? {})) }),
    openRungs: () => openRungs(ladderCtx()).map((r) => r.kind),
    card: (cardId) => world.cardScreen(cardId),
    cardIds: () => world.cardIds(),
    spotScreen: (id, dx, y, dz) => world.spotScreen(id, dx, y, dz),
    today: () => dayNumber(),
    mithuScreen: () => world.mithuScreen(),
    cardReady: (id) => world.cardReady(id),
    cardsReady: () => (current?.round?.optionIds ?? []).every((id) => world.cardReady(id)),
    spoken: () => spoken().slice(),
    playedClips: () => playedClips().slice(),
    stickerSprites: () => world.stickerCount,
    info: () => world.info(),
    layoutSpots,
    settings: () => ({ ...settings }),
    traceTarget: () => current?.target ?? null,
    traceBox: () => (traceHandle ? { rect: traceHandle.canvas.getBoundingClientRect().toJSON(), pad: traceHandle.pad, span: traceHandle.span, size: traceHandle.size } : null),
  };
}
