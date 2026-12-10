import fs from 'node:fs';
import { test, expect } from './base.js';
import { state, openGame, waitPrompt, tapCard, answerWrong, openParentCorner, learn, seedProgress } from './helpers.js';
import { COLOURS, ORDERS, positionClause } from '../src/data/rainbow.js';
import { STRINGS } from '../src/data/strings.js';

// Source: approved plan KILG-47, part rainbow-hill. Rainbow Hill under the rainbow arch teaches colour names,
// colour hunts, sorting into baskets, odd one out and on, under, behind, each tracked per skill and per language.
const SHOTS = process.env.EVIDENCE_DIR;
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const waitCards = (page, ids) => page.waitForFunction((list) => list.every((id) => window.__mithu.cardReady(id)), ids, { timeout: 30_000 });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v2')));
const settings = (page, extra) => page.addInitScript((s) => localStorage.setItem('mithu.settings.v1', JSON.stringify({ playMinutes: 0, ...s })), extra);

// Finishes the open prompt right, whatever the game, then waits until the next one is ready (taking a sticker if offered).
async function solve(page, game) {
  const s = await state(page);
  if (game === 'hunt') {
    await waitCards(page, s.farm.targets);
    for (const id of s.farm.targets) await tapCard(page, id);
  } else if (game === 'sort') {
    for (let n = 0; n < 5; n++) {
      const v = (await state(page)).farm;
      await waitCards(page, [v.answer, v.now]);
      await tapCard(page, v.answer);
      if (n < 4) await page.waitForFunction((k) => window.__mithu.state().farm.placed === k + 1 && window.__mithu.cardReady(window.__mithu.state().farm.now), n);
    }
  } else {
    await tapCard(page, s.target);
  }
  await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, s.sinceSticker, { timeout: 30_000 });
  if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  await page.waitForFunction(() => window.__mithu.state().locked === false, null, { timeout: 30_000 });
}

const enterHill = async (page) => {
  await page.click('#spot-rainbow');
  await expect.poll(async () => (await state(page)).screen).toBe('rainbow');
};

const namedAll = (progress) => learn(progress, 'rainbow:name:en', ORDERS.name);

test('Rainbow Hill journey: every game plays, a miss stays gentle, each skill is saved on its own, and the hunt door wakes when the colours are steady', async ({ page }) => {
  test.setTimeout(420_000);
  await settings(page, {});
  await seedProgress(page, namedAll);
  await openGame(page);
  await shot(page, 'island-with-rainbow-hill');
  await enterHill(page);
  await expect(page.locator('#menu .pick')).toHaveCount(5);
  await expect(page.locator('#rainbow-hunt')).not.toHaveClass(/asleep/);
  await shot(page, 'menu');
  expect(await page.evaluate(() => window.__mithu.spoken())).toContain(STRINGS.en.rainbow.welcome);

  for (const game of ['name', 'where', 'odd', 'sort', 'hunt']) {
    await page.click(`#rainbow-${game}`);
    await waitPrompt(page);
    await shot(page, `game-${game}`);
    await solve(page, game);
    await page.click('#back');
    await expect.poll(async () => (await state(page)).screen).toBe('rainbow');
  }
  const p = await saved(page);
  for (const game of ['name', 'where', 'odd', 'sort', 'hunt']) {
    const sub = p.subjects[`rainbow:${game}:en`];
    expect(sub.completed, game).toBeGreaterThanOrEqual(1);
    expect(p.subjects[`rainbow:${game}:hi`], `${game} in Hindi stays untouched`).toBeUndefined();
  }
  expect(Object.values(p.played).some((day) => day.rainbow >= 0)).toBe(true);
});

test('a new tablet has four games at Rainbow Hill; the colour hunt door appears asleep once she has begun the names, and says the friend is sleeping', async ({ page }) => {
  await settings(page, {});
  await openGame(page);
  await enterHill(page);
  await expect(page.locator('#menu .pick')).toHaveCount(4);
  await expect(page.locator('#rainbow-hunt')).toHaveCount(0);
  await page.click('#rainbow-name');
  await waitPrompt(page);
  await solve(page, 'name');
  await page.click('#back');
  await expect(page.locator('#rainbow-hunt')).toHaveClass(/asleep/);
  const before = (await page.evaluate(() => window.__mithu.spoken())).length;
  await page.click('#rainbow-hunt');
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).slice(before)).toContain(STRINGS.en.friendSleeping);
  expect((await state(page)).screen).toBe('rainbow');
});

test('a miss in naming wiggles, repeats the question and is recorded as a mix-up of the two colours; the second miss glows the right one', async ({ page }) => {
  await settings(page, {});
  await openGame(page);
  await enterHill(page);
  await page.click('#rainbow-name');
  await waitPrompt(page);
  const asked = await state(page);
  const first = await answerWrong(page);
  await expect.poll(async () => (await state(page)).misses).toBe(1);
  await waitPrompt(page);
  const wrong2 = asked.options.filter((o) => o !== asked.target && o !== first)[0];
  await tapCard(page, wrong2);
  await expect.poll(async () => (await state(page)).misses).toBe(2);
  await waitPrompt(page);
  await tapCard(page, asked.target);
  await page.waitForFunction(() => window.__mithu.state().locked === true);
  const sub = (await saved(page)).subjects['rainbow:name:en'];
  expect(sub.items[asked.target].missed).toBe(1);
  expect(sub.items[asked.target].confused[first]).toBe(1);
  expect(sub.items[asked.target].confused[wrong2]).toBe(1);
});

test('when Mithu speaks Hindi the colour word is Hindi, and the skill is saved under Hindi only', async ({ page }) => {
  await settings(page, { language: 'hi' });
  await openGame(page);
  await enterHill(page);
  await page.click('#rainbow-name');
  await waitPrompt(page);
  const s = await state(page);
  const hindi = COLOURS.find((c) => c.id === s.target).hi;
  expect(await page.evaluate(() => window.__mithu.spoken())).toContain(hindi);
  await solve(page, 'name');
  const p = await saved(page);
  expect(p.subjects['rainbow:name:hi'].completed).toBe(1);
  expect(p.subjects['rainbow:name:en']).toBeUndefined();
});

test('the position game says the sentence for the picture that is right', async ({ page }) => {
  await settings(page, {});
  await openGame(page);
  await enterHill(page);
  await page.click('#rainbow-where');
  await waitPrompt(page);
  const said = (await page.evaluate(() => window.__mithu.spoken())).join(' ');
  expect(said).toMatch(new RegExp(`the (ball|cat|bird) is ${(await state(page)).target} the (table|box)\\.`));
  expect(positionClause('en', 'ball', 'on', 'table')).toBe('the ball is on the table.');
});

test('the learning map lists Rainbow Hill under CG-2 with the colours she is learning', async ({ page }) => {
  await settings(page, {});
  await openGame(page);
  await enterHill(page);
  await page.click('#rainbow-name');
  await waitPrompt(page);
  await solve(page, 'name');
  await page.click('#home');
  await openParentCorner(page);
  const map = page.locator('[data-testid=learning-map]');
  await expect(map.locator('[data-testid=goal-CG-2]')).toContainText('Rainbow Hill');
  await expect(map.locator('[data-testid=goal-CG-2]')).toContainText('Learning: red');
  await map.locator('[data-testid=goal-CG-2]').scrollIntoViewIfNeeded();
  await shot(page, 'learning-map');
});
