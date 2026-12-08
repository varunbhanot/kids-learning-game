import { PHRASES } from '../src/data/variety.js';
import { test, expect } from './base.js';
import { state, openGame, waitPrompt, answerRight, answerWrong, playOnePrompt, pickSticker, drawLetter, tapCard, openParentCorner } from './helpers.js';
import { AKSHAR_ORDER, JOIN_WORDS } from '../src/data/akshar.js';
import fs from 'node:fs';

const shot = async (page, name) => {
  if (process.env.EVIDENCE) await page.screenshot({ path: `${process.env.EVIDENCE}/${name}.png` });
};

// A device with a Hindi voice; speech is logged, not played.
const hindiVoice = (page) => page.addInitScript(() => {
  speechSynthesis.getVoices = () => [{ name: 'Local Hindi', lang: 'hi-IN', localService: true }, { name: 'Local English', lang: 'en-IN', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  // short, so a run is fast; waitPrompt, not this delay, waits for the cards to finish popping in
  speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 250);
});

// `steady` of the first `met` aksharas steady; optionally some two-letter words steady, saved the way the game saves them.
function seed(page, { met = 27, steady = 27, joinSteady = null } = {}) {
  const sub = (ids, n) => ({ introduced: ids, items: Object.fromEntries(ids.map((id, i) => [id, { step: i < n ? 2 : 1, seen: 4, right: 4, missed: 0 }])), cycle: [], missStreak: 0, completed: 40, lastId: null });
  const subjects = { akshar: sub(AKSHAR_ORDER.slice(0, met), steady) };
  if (joinSteady !== null) subjects.join = sub(JOIN_WORDS.map((w) => w.word), joinSteady);
  const progress = { version: 1, subjects, stickers: [], sinceSticker: 0 };
  return page.addInitScript((p) => { if (!localStorage.getItem('mithu.progress.v2')) localStorage.setItem('mithu.progress.v1', JSON.stringify(p)); }, progress);
}

const enter = async (page, kind) => {
  await page.click('#spot-pond');
  await page.click(`#act-${kind}`);
};
const goHome = async (page) => {
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
};

// Intent: captain's choice on the review - say the word until she knows it, then letters only.
test('a steady two-letter word is said as letters and named after the right tap', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, { met: 27, steady: 27, joinSteady: 6 });
  await openGame(page);
  await enter(page, 'join');
  await waitPrompt(page);
  const { target } = await state(page);
  expect(await page.evaluate(() => window.__mithu.spoken())).not.toContain(target);
  await answerRight(page);
  await expect.poll(async () => page.evaluate(() => window.__mithu.spoken())).toContain(target);
});

// Intent: approved piece B - catch the letter, pressure-free: a miss wiggles, 2 misses glow, a sticker after 5.
test('Akshar Pond journey: catch the letter, miss twice, sticker after 5, reload keeps progress, nothing leaves the device', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await hindiVoice(page);
  await openGame(page);
  await shot(page, 'pond-island');
  await page.click('#spot-pond');
  await expect(page.locator('#menu')).toBeVisible();
  await shot(page, 'pond-menu');
  await expect(page.locator('#act-join')).toHaveClass(/asleep/);
  await expect(page.locator('#act-matra')).toHaveClass(/asleep/);
  await page.click('#act-catch');
  await waitPrompt(page);
  await shot(page, 'pond-catch');
  const first = await state(page);
  expect(first.kind).toBe('catch');
  expect(AKSHAR_ORDER).toContain(first.target);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(PHRASES.hi.catchAsk.some((x) => said.includes(x))).toBe(true);
  expect(said.some((x) => x.startsWith(first.target + ' से'))).toBe(true);

  await answerWrong(page);
  await expect.poll(async () => (await state(page)).misses).toBe(1);
  await page.waitForTimeout(300);
  await shot(page, 'pond-miss');
  await waitPrompt(page);
  const second = (await state(page)).options.filter((o) => o !== first.target)[1];
  await tapCard(page, second);
  await expect.poll(async () => (await state(page)).misses).toBe(2);
  await page.waitForTimeout(800);
  await shot(page, 'pond-glow');
  const text = (await page.locator('body').innerText()).toLowerCase();
  for (const word of ['score', 'timer', 'lives', 'streak', 'game over', 'wrong', 'incorrect']) expect(text).not.toContain(word);
  await waitPrompt(page);
  await answerRight(page);
  for (let i = 0; i < 4; i++) await playOnePrompt(page);
  await expect(page.locator('[data-testid=stickers]')).toBeVisible();
  await shot(page, 'pond-sticker');
  await pickSticker(page);

  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  const after = await state(page);
  expect(after.aksharIntroduced.length).toBeGreaterThanOrEqual(3);
  expect(after.aksharIntroduced.slice(0, 3)).toEqual(['अ', 'आ', 'इ']);
  const right = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('mithu.progress.v2')).subjects.akshar.items).reduce((n, i) => n + i.right, 0));
  expect(right).toBeGreaterThanOrEqual(1);
  const origin = new URL(page.url()).origin;
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  fs.writeFileSync(`${process.env.EVIDENCE ?? '/tmp'}/pond-requests.log`, requests.join('\n'));
});

// Intent: with no Hindi voice and no Hindi clips Mithu still says every prompt, in English with roman names.
test('without a Hindi voice or clips the pond speaks roman names in English', async ({ page }) => {
  await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
  // Stand-in: a computer with no installed voices (real voices vary per device).
  await page.addInitScript(() => { speechSynthesis.getVoices = () => []; });
  await openGame(page);
  await enter(page, 'catch');
  await waitPrompt(page);
  const said = (await page.evaluate(() => window.__mithu.spoken())).join(' ');
  expect(PHRASES.en.catchAsk.some((x) => said.includes(x))).toBe(true);
  expect(said).not.toMatch(/[ऀ-ॿ]/);
});

// Intent: piece B - first sound with pictures (कमल for क); Home leaves at once.
test('first sound shows three pictures and Home leaves', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, { met: 8, steady: 0 });
  await openGame(page);
  await enter(page, 'first');
  await waitPrompt(page);
  await shot(page, 'pond-first');
  const s = await state(page);
  expect(s.kind).toBe('first');
  expect(s.options).toHaveLength(3);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said).toContain(s.target);
  await answerRight(page);
  await goHome(page);
});

// Intent: piece B - words wait for 12 steady aksharas, and a new player's tap on them does nothing.
test('Join letters stays asleep below 12 steady aksharas', async ({ page }) => {
  await seed(page, { met: 27, steady: 11 });
  await openGame(page);
  await page.click('#spot-pond');
  await expect(page.locator('#act-join')).toHaveClass(/asleep/);
  await page.click('#act-join');
  expect((await state(page)).screen).toBe('pond');
});

test('Join letters shows the written word and picture choices made only of met letters', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, { met: 27, steady: 20 });
  await openGame(page);
  await page.click('#spot-pond');
  await expect(page.locator('#act-join')).not.toHaveClass(/asleep/);
  await expect(page.locator('#act-matra')).toHaveClass(/asleep/);
  await page.click('#act-join');
  await waitPrompt(page);
  await shot(page, 'pond-join');
  const s = await state(page);
  expect(s.kind).toBe('join');
  expect(s.options).toHaveLength(3);
  await expect(page.locator('#wordbar')).toHaveText(s.target);
  const met = new Set((await state(page)).aksharIntroduced);
  for (const w of s.options) for (const l of JOIN_WORDS.find((x) => x.word === w).letters) expect(met.has(l)).toBe(true);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said).toContain(s.target);
  await answerRight(page);
  await goHome(page);
  await expect(page.locator('#wordbar')).toBeHidden();
});

// Intent: piece B - आ matra words open once the two-letter words are steady (4 of them).
test('आ words stay asleep with 3 steady two-letter words and open with 4', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, { met: 27, steady: 27, joinSteady: 3 });
  await openGame(page);
  await page.click('#spot-pond');
  await expect(page.locator('#act-matra')).toHaveClass(/asleep/);
  await page.click('#act-matra');
  expect((await state(page)).screen).toBe('pond');
});

test('आ words play when 4 two-letter words are steady', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, { met: 27, steady: 27, joinSteady: 4 });
  await openGame(page);
  await page.click('#spot-pond');
  await expect(page.locator('#act-matra')).not.toHaveClass(/asleep/);
  await page.click('#act-matra');
  await waitPrompt(page);
  await shot(page, 'pond-matra');
  const s = await state(page);
  expect(s.kind).toBe('matra');
  expect(s.target).toContain('ा');
  await expect(page.locator('#wordbar')).toHaveText(s.target);
  await answerRight(page);
  await goHome(page);
});

// Intent: piece B - tracing akshar; completing the path counts as a prompt toward the sticker.
test('tracing an akshar with a finger completes it', async ({ page }) => {
  await hindiVoice(page);
  await openGame(page);
  await enter(page, 'htrace');
  await page.waitForFunction(() => window.__mithu.traceBox());
  await shot(page, 'pond-trace');
  // Review f20: the painter once died on its first frame; a live one moves the arrows, so the canvas changes.
  const frame = () => page.evaluate(() => window.__mithu.traceBox() && document.querySelector('[data-testid=trace-canvas]').toDataURL());
  await page.waitForTimeout(1500); // past the first frame, which a dead painter still draws
  const before = await frame();
  await expect.poll(frame, { timeout: 5000 }).not.toBe(before);
  const letter = await page.evaluate(() => window.__mithu.traceTarget());
  await drawLetter(page, letter, 0.5);
  await page.waitForTimeout(600);
  await shot(page, 'pond-trace-drawn');
  await drawLetter(page, letter);
  await shot(page, 'pond-traced');
  await expect.poll(async () => (await state(page)).sinceSticker, { timeout: 15_000 }).toBe(1);
  await page.click('#back');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#act-htrace')).toBeVisible();
  await goHome(page);
});

test('half a traced akshar does not finish the prompt, the whole one does', async ({ page }) => {
  await openGame(page);
  await enter(page, 'htrace');
  await page.waitForFunction(() => window.__mithu.traceBox() && window.__mithu.state().locked === false);
  const letter = await page.evaluate(() => window.__mithu.traceTarget());
  await drawLetter(page, letter, 0.5);
  await page.waitForTimeout(300);
  // acceptance locks the prompt at once, so an unlocked prompt means the half trace was refused
  expect((await state(page)).locked).toBe(false);
  expect((await state(page)).sinceSticker).toBe(0);
  await drawLetter(page, letter);
  await expect.poll(async () => (await state(page)).locked, { timeout: 5000 }).toBe(true);
});

// Intent: approved plan - the grown-up corner records the Hindi akshar and the pond plays the recording.
test('a recorded akshar is played in the pond instead of the voice', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended?.(), 10); return Promise.resolve(); };
  });
  await hindiVoice(page);
  await openGame(page);
  await openParentCorner(page);
  await page.locator('.clip[data-letter="अ"] [data-act=rec]').click();
  await expect(page.locator('[data-testid=parent-note]')).toContainText('Saved the sound for अ', { timeout: 10_000 });
  await expect(page.locator('.clip[data-letter="अ"] [data-act=play]')).toBeVisible();
  for (const l of ['आ', 'इ']) {
    await page.locator(`.clip[data-letter="${l}"] [data-act=rec]`).click();
    await expect(page.locator('[data-testid=parent-note]')).toContainText(`Saved the sound for ${l}`, { timeout: 10_000 });
  }
  await page.click('#p-save');
  await enter(page, 'catch');
  await waitPrompt(page);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said.some((x) => x.startsWith('[clip:'))).toBe(true);
});
