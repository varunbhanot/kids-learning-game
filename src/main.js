import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './style.css';
import { createWorld } from './world/world.js';
import { JOLLY_ORDER, ABC_ORDER, FIRST_SOUND_WORDS, BLEND_WORDS } from './data/phonics.js';
import { t, STICKERS } from './data/strings.js';
import { pickNext, recordPrompt, choicesFor, steadyCount } from './engine/adaptive.js';
import { createRound, tap } from './engine/round.js';
import { loadProgress, saveProgress, subjectOf, countPrompt, freshProgress, clearProgress } from './engine/progress.js';
import { loadSettings, saveSettings } from './engine/settings.js';
import { createWindDown, markPlaying, checkAtRoundEnd } from './engine/winddown.js';
import { say, stopSpeaking, spoken, voiceStatus } from './audio/voice.js';
import { listClipKeys } from './audio/clips.js';
import { mountTrace } from './activities/trace.js';
import { FARM_MENU, buildFarmPrompt } from './activities/farm.js';
import { farmOrder } from './engine/numeracy.js';
import { openParent } from './ui/parent.js';
import { registerOffline } from './pwa.js';

registerOffline();

const $ = (id) => document.getElementById(id);
const PETALS = ['#ffb3d9', '#c9b3ff', '#b3e6ff', '#ffe0a8', '#b9f0b0'];
const BLEND_UNLOCK_STEADY = 12;

let settings = loadSettings();
let progress = loadProgress();
const wind = createWindDown();
const world = createWorld($('scene'));
let clipKeys = new Set();
const refreshClips = async () => { clipKeys = new Set(await listClipKeys()); };
refreshClips();

// Hindi prompts need an on-device Hindi voice; until one exists Mithu speaks English so she hears every prompt.
const lang = () => (settings.language === 'hi' && voiceStatus().hi ? 'hi' : 'en');
const tx = () => t(lang());
const order = () => (settings.order === 'abc' ? ABC_ORDER : JOLLY_ORDER);
const phonics = () => subjectOf(progress, 'phonics', order());
const persist = () => saveProgress(progress);
const rand = (list) => list[Math.floor(Math.random() * list.length)];
const exampleWord = (l) => FIRST_SOUND_WORDS[l]?.word ?? 'box';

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
  run++;
  busy = false;
  current = null;
  traceHandle?.stop();
  traceHandle = null;
  stopSpeaking();
  world.setTalking(false);
  world.clearStage();
  hide('menu', 'trace', 'sticker', 'say', 'back', 'home', 'spots');
}

const pick = (label, icon, id, cls = '') => `<button class="pick ${cls}" id="${id}" aria-label="${label}"><span class="icon">${icon}</span><span>${label}</span></button>`;

function showIsland() {
  leave();
  screen = 'island';
  if (wind.asleep) return showSleep();
  world.flyTo('island');
  $('spots').innerHTML = pick('Sound Garden', '🌸', 'spot-garden') + pick('Akshar Pond', '🪷', 'spot-pond') + pick('Counting Farm', '🐇', 'spot-farm');
  $('spot-garden').onclick = () => goSpot('garden');
  $('spot-pond').onclick = () => goSpot('pond');
  $('spot-farm').onclick = () => goSpot('farm');
  show('spots');
}

function goSpot(name) {
  if (wind.asleep) return showSleep();
  if (name === 'garden') return showGardenMenu();
  if (name === 'farm') return showFarmMenu();
  leave();
  screen = name;
  world.flyTo(name);
  show('home');
  talk([{ text: tx().friendSleeping, lang: lang() }]);
}

function gardenOpen() {
  return { blend: steadyCount(phonics()) >= BLEND_UNLOCK_STEADY && blendEligible().length >= 3 };
}

function showGardenMenu() {
  leave();
  screen = 'garden';
  activitySpot = 'garden';
  world.flyTo('garden');
  const open = gardenOpen();
  $('menu').classList.remove('farm');
  $('menu').innerHTML =
    pick('Pop the sound', '🌼', 'act-pop') + pick('I spy', '🔎', 'act-ispy') +
    pick('Blend train', open.blend ? '🚂' : '🌱', 'act-blend', open.blend ? '' : 'asleep') + pick('Trace', '✏️', 'act-trace');
  $('act-pop').onclick = () => startActivity('pop');
  $('act-ispy').onclick = () => startActivity('ispy');
  $('act-blend').onclick = () => (open.blend ? startActivity('blend') : talk([{ text: tx().friendSleeping, lang: lang() }]));
  $('act-trace').onclick = () => startActivity('trace');
  show('menu', 'home');
  talk([{ text: tx().gardenWelcome, lang: lang() }]);
}

function showFarmMenu() {
  leave();
  screen = 'farm';
  activitySpot = 'farm';
  world.flyTo('farm');
  $('menu').classList.add('farm');
  $('menu').innerHTML = FARM_MENU.map((m) => pick(m.label, m.icon, `farm-${m.kind}`)).join('');
  FARM_MENU.forEach((m) => { $(`farm-${m.kind}`).onclick = () => startActivity(`farm-${m.kind}`); });
  show('menu', 'home');
  talk([{ text: tx().farm.welcome, lang: lang() }]);
}

// ---- activities ---------------------------------------------------------
function blendEligible() {
  const met = new Set(phonics().introduced);
  return BLEND_WORDS.filter((w) => [...w.word].every((l) => met.has(l))).map((w) => w.word);
}
function blendSubject() {
  const eligible = blendEligible();
  const s = subjectOf(progress, 'blend', eligible);
  return { s, eligible };
}

// "s, as in sun": letter and word go to the English voice, the joining word to the Hindi one.
function soundParts(letter) {
  const word = exampleWord(letter);
  if (clipKeys.has(letter)) return [{ clip: letter, fallback: `${letter}, ${t('en').soundJoin} ${word}` }];
  if (lang() === 'hi') return [{ text: letter, lang: 'en' }, { text: t('hi').soundJoin, lang: 'hi' }, { text: word, lang: 'en' }];
  return [{ text: `${letter}, ${t('en').soundJoin} ${word}`, lang: 'en' }];
}
const letterPart = (letter) => (clipKeys.has(letter) ? { clip: letter, fallback: letter } : { text: letter, lang: 'en' });

function startActivity(kind) {
  if (wind.asleep) return showSleep();
  leave();
  screen = `activity:${kind}`;
  activitySpot = kind.startsWith('farm-') ? 'farm' : 'garden';
  $('back').textContent = activitySpot === 'farm' ? '🐇' : '🌼';
  $('back').setAttribute('aria-label', activitySpot === 'farm' ? 'Back to the farm' : 'Back to the garden');
  markPlaying(wind);
  show('home', 'back', 'say');
  nextPrompt(kind, run);
}

async function nextPrompt(activity, id) {
  if (!alive(id)) return;
  if (activity.startsWith('farm-')) return nextFarmPrompt(activity.slice(5), id);
  let kind = activity;
  busy = true;
  const sub = phonics();
  const phase = tx();
  let target, parts, cards, subjectName = 'phonics';
  let wordAfter = false;
  const next = pickNext(sub);
  target = next.id;
  if (kind === 'ispy' && !FIRST_SOUND_WORDS[target]) kind = 'pop'; // x has no picture word
  if (kind === 'pop') {
    const ids = choicesFor(sub, target, 3);
    cards = ids.map((l, i) => ({ id: l, text: l, petal: PETALS[i % PETALS.length] }));
    parts = [{ text: phase.popAsk, lang: lang() }, ...soundParts(target)];
  } else if (kind === 'ispy') {
    const ids = choicesFor(sub, target, 3, Math.random, (l) => FIRST_SOUND_WORDS[l]);
    cards = ids.map((l, i) => ({ id: l, icon: FIRST_SOUND_WORDS[l].icon, petal: PETALS[i % PETALS.length] }));
    parts = [{ text: phase.ispyAsk, lang: lang() }, letterPart(target)];
  } else if (kind === 'blend') {
    const { s } = blendSubject();
    subjectName = 'blend';
    target = pickNext(s).id;
    const ids = choicesFor(s, target, 3);
    cards = ids.map((w, i) => ({ id: w, icon: BLEND_WORDS.find((b) => b.word === w).icon, petal: PETALS[i % PETALS.length] }));
    // Say the word first only until every one of its sounds is recorded, so blending is real
    // once a grown-up has recorded them; the word is then named after her right tap.
    const recorded = [...target].every((l) => clipKeys.has(l));
    wordAfter = recorded;
    parts = [...[...target].map(letterPart), ...(recorded ? [] : [{ text: target, lang: 'en' }]), { text: phase.blendTail, lang: lang() }];
  } else {
    const letter = target;
    screen = 'activity:trace';
    parts = [{ text: phase.traceAsk, lang: lang() }, ...soundParts(letter)];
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
  world.showCards(spec.cards);
  for (const step of spec.script) {
    if (!alive(id)) return;
    if (step.say) await talk(step.say);
    if (step.add) world.addCards(step.add);
    if (step.away) { world.flyAway(step.away); await new Promise((r) => setTimeout(r, 1300)); }
  }
  if (alive(id) && current) current.locked = false;
}

const farmApi = { world, say: (parts) => talk(parts), succeed: (misses, lead) => succeed(misses, lead) };

async function onTraceDone(id, letter) {
  if (!alive(id) || !current || current.locked) return;
  current.locked = true;
  await talk([{ text: rand(tx().cheer), lang: lang() }]);
  await finishPrompt(id);
}

// Finish: save, maybe a sticker, maybe sunset, then the next prompt.
function recordAnswer(subject, target, misses) {
  if (subject.startsWith('farm:')) {
    const kind = subject.slice(5);
    recordPrompt(farmSubject(kind), target, misses, farmOrder(kind, settings.numberCap));
    persist();
    return;
  }
  const blend = subject === 'blend';
  recordPrompt(blend ? blendSubject().s : phonics(), target, misses, blend ? blendEligible() : order());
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
  recordAnswer(current.subjectName, current.subjectId ?? current.target, misses);
  const cheer = [...lead, { text: rand(tx().cheer), lang: lang() }];
  if (current.wordAfter) cheer.unshift({ text: current.target, lang: 'en' });
  talk(cheer).then(() => finishPrompt(id));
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
    const parts = [{ text: tx().tryAgain, lang: lang() }, ...current.parts];
    if (r.glow) {
      world.glow(current.target);
      parts.push({ text: tx().glow, lang: lang() });
    }
    talk(parts);
  }
}

async function chooseSticker(id) {
  const options = [...STICKERS].sort(() => Math.random() - 0.5).slice(0, 3);
  $('sticker').innerHTML = `<div class="stickers" data-testid="stickers">${options.map((s) => `<button class="pick" data-sticker="${s}" aria-label="Sticker ${s}"><span class="icon">${s}</span></button>`).join('')}</div>`;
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
  talk([{ text: tx().stickerPlaced, lang: lang() }]);
}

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
  hide('spots', 'menu', 'home', 'back', 'say');
  if (speak) talk([{ text: tx().sunset(settings.name), lang: lang() }]);
}
function wake() {
  wind.asleep = false;
  wind.startedAt = null;
  world.setNight(false);
  hide('sleep');
}
setInterval(() => {
  if (!busy && !wind.asleep && screen !== 'sleep' && checkAtRoundEnd(wind, settings.playMinutes)) sunset();
}, 2000);

// ---- input --------------------------------------------------------------
let greeted = false;
function greetOnce() {
  if (greeted) return;
  greeted = true;
  if (screen === 'island' && !wind.asleep) talk([{ text: tx().hello(settings.name), lang: lang() }]);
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
  else if (screen === 'island' && !wind.asleep) talk([{ text: tx().hello(settings.name), lang: lang() }]);
}
$('say').onclick = repeat;
$('home').onclick = showIsland;
$('back').onclick = () => (activitySpot === 'farm' ? showFarmMenu() : showGardenMenu());
$('grownup').onclick = () => {
  stopSpeaking();
  openParent($('parent'), {
    settings,
    progress,
    setSettings: (next) => { settings = { ...settings, ...next }; saveSettings(settings); },
    wake: () => { wake(); },
    reset: () => { clearProgress(); Object.assign(progress, freshProgress()); world.clearStickers(); },
    onClose: async () => { await refreshClips(); if (wind.asleep) showSleep(); else showIsland(); },
  });
};

// ---- start --------------------------------------------------------------
progress.stickers.forEach((s, i) => world.addSticker(s, i));
Promise.all([document.fonts.load('700 40px Andika'), document.fonts.load('700 40px "Noto Sans Devanagari"')]).finally(showIsland);

if (new URLSearchParams(location.search).has('hooks')) {
  // Read-only view for the browser journey; no way to answer for her.
  window.__mithu = {
    state: () => ({ screen, busy, asleep: wind.asleep, target: current?.target ?? null, options: current?.round?.optionIds ?? null, misses: current?.round?.misses ?? 0, stickers: progress.stickers.length, sinceSticker: progress.sinceSticker, locked: current?.locked ?? null, introduced: progress.subjects.phonics?.introduced ?? [], farm: current?.view?.() ?? null }),
    card: (cardId) => world.cardScreen(cardId),
    cardIds: () => world.cardIds(),
    cardsReady: () => (current?.round?.optionIds ?? []).every((id) => world.cardReady(id)),
    spoken: () => spoken().slice(),
    stickerSprites: () => world.stickerCount,
    settings: () => ({ ...settings }),
    traceTarget: () => current?.target ?? null,
    traceBox: () => (traceHandle ? { rect: traceHandle.canvas.getBoundingClientRect().toJSON(), pad: traceHandle.pad, span: traceHandle.span, size: traceHandle.size } : null),
  };
}
