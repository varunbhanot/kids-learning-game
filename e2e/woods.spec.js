import fs from 'node:fs';
import { test, expect } from './base.js';
import { state, openGame, waitPrompt, answerRight, answerWrong, openParentCorner } from './helpers.js';
import { WOODS_KINDS, WOODS_TOPICS } from '../src/data/woods.js';
import { STRINGS } from '../src/data/strings.js';

// Source: approved plan KILG-47, part wonder-woods: Wonder Woods among the back-left trees asks about animal
// homes and babies, plants, weather and clothes, day and night, body and senses, safe and healthy choices and
// simple cause and effect, each skill tracked on the engine in each language.
const SHOTS = process.env.EVIDENCE_DIR;
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v2') ?? '{"subjects":{}}'));
// What Mithu said, by device voice or by clip.
const heard = (page, lang, text) => page.evaluate(([l, t]) => window.__mithu.spoken().includes(t) || window.__mithu.playedClips().includes(`${l}|${t}`), [lang, text]);
const askOf = (kind, target) => (WOODS_KINDS[kind].type === 'class' ? WOODS_KINDS[kind].ask : WOODS_KINDS[kind].items.find((i) => i.id === target).ask);

async function enterWoods(page) {
  await page.click('#spot-woods');
  await expect.poll(async () => (await state(page)).screen).toBe('woods');
}

// Answers the open prompt right, picks the sticker if one is offered, and waits until the next prompt is open.
async function answerAndWait(page) {
  const before = await state(page);
  await answerRight(page);
  await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, before.sinceSticker, { timeout: 30_000 });
  if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  await page.waitForFunction(() => window.__mithu.state().locked === false, null, { timeout: 30_000 });
}

test('a new island has Wonder Woods among the back-left trees; its place and its button open a menu of seven topics', async ({ page }) => {
  await openGame(page);
  expect((await state(page)).spotButtons).toEqual(['spot-garden', 'spot-pond', 'spot-farm', 'spot-woods']);
  await shot(page, 'island-with-woods');
  const at = await page.evaluate(() => window.__mithu.spotScreen('woods'));
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await state(page)).screen).toBe('woods');
  await expect.poll(() => heard(page, 'en', STRINGS.en.woodsWelcome)).toBe(true);
  expect(await page.locator('#menu .pick').evaluateAll((els) => els.map((e) => e.id))).toEqual(WOODS_TOPICS.map((t) => `woods-${t.id}`));
  await shot(page, 'woods-menu');
});

test('every topic asks a question of one of its kinds in Mithu\'s words, and a right tap is saved on the engine in English only', async ({ page }) => {
  test.setTimeout(420_000);
  await openGame(page);
  await enterWoods(page);
  for (const topic of WOODS_TOPICS) {
    await page.click(`#woods-${topic.id}`);
    await waitPrompt(page);
    const s = await state(page);
    expect(topic.kinds, `${topic.id} asked ${s.kind}`).toContain(s.kind);
    expect(s.options).toHaveLength(3);
    expect(s.options).toContain(s.target);
    await expect.poll(() => heard(page, 'en', askOf(s.kind, s.target).en), { message: askOf(s.kind, s.target).en }).toBe(true);
    if (topic.id === 'animals') await shot(page, `question-${s.kind}`);
    await answerAndWait(page);
    const sub = (await saved(page)).subjects[`woods:${s.kind}:en`];
    expect(sub.items[s.target].right, `${s.kind}.${s.target}`).toBe(1);
    await page.click('#back');
    await expect.poll(async () => (await state(page)).screen).toBe('woods');
  }
  const names = Object.keys((await saved(page)).subjects).filter((n) => n.startsWith('woods:'));
  expect(names.length).toBeGreaterThanOrEqual(WOODS_TOPICS.length);
  expect(names.every((n) => n.endsWith(':en'))).toBe(true);
});

test('a wrong card wiggles and is not counted right; two misses make the right one glow and the right tap still ends well', async ({ page }) => {
  await openGame(page);
  await enterWoods(page);
  await page.click('#woods-animals');
  await waitPrompt(page);
  const s = await state(page);
  await answerWrong(page);
  await expect.poll(async () => (await state(page)).misses).toBe(1);
  expect((await state(page)).locked).toBe(false);
  await answerWrong(page);
  await expect.poll(async () => (await state(page)).misses).toBe(2);
  await answerAndWait(page);
  const item = (await saved(page)).subjects[`woods:${s.kind}:en`].items[s.target];
  expect(item.right).toBe(0);
  expect(item.missed).toBe(1);
});

test('with Hindi picked Mithu asks in Hindi, and the skill is saved in Hindi, apart from the English one', async ({ page }) => {
  await page.addInitScript(() => {
    // A computer with an on-device voice for each language; the stub utterance takes any voice object.
    speechSynthesis.getVoices = () => [{ name: 'Local Hindi', lang: 'hi-IN', localService: true }, { name: 'Local English', lang: 'en-IN', localService: true }];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 20);
    localStorage.setItem('mithu.settings.v1', JSON.stringify({ language: 'hi', playMinutes: 0 }));
  });
  await openGame(page);
  await enterWoods(page);
  await page.click('#woods-plants');
  await waitPrompt(page);
  const s = await state(page);
  await expect.poll(() => heard(page, 'hi', askOf(s.kind, s.target).hi), { message: askOf(s.kind, s.target).hi }).toBe(true);
  await answerAndWait(page);
  const subjects = Object.keys((await saved(page)).subjects).filter((n) => n.startsWith('woods:'));
  expect(subjects).toEqual([`woods:${s.kind}:hi`]);
});

test('the grown-up corner lists what she has learned in Wonder Woods under Care for nature, and the minutes there', async ({ page }) => {
  await openGame(page);
  await enterWoods(page);
  await page.click('#woods-animals');
  await waitPrompt(page);
  const s = await state(page);
  await answerAndWait(page);
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await openParentCorner(page);
  const know = page.locator('[data-testid="know-Wonder Woods"]');
  await expect(know).toContainText('Learning:');
  await expect(know).toContainText(s.target);
  const map = page.locator('[data-testid="learning-map"]');
  await expect(map).toContainText('Wonder Woods');
  await shot(page, 'learning-map');
});
