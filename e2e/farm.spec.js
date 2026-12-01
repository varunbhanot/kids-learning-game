import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { state, openGame, waitPrompt, answerRight, answerWrong, tapCard } from './helpers.js';

const shot = async (page, name) => {
  // cards grow in over about a second; wait so the picture shows them whole
  if (process.env.EVIDENCE) await page.waitForTimeout(1500);
  if (process.env.EVIDENCE) await page.screenshot({ path: `${process.env.EVIDENCE}/${name}.png` });
};
const farmKinds = ['feed', 'numeral', 'compare', 'add', 'take', 'pattern', 'shape'];

// Gives the bunny the asked number of bananas, or finds every target shape, or taps the right card.
async function solve(page, kind) {
  const s = await state(page);
  if (kind === 'feed') {
    for (let i = 0; i < s.farm.need; i++) await tapCard(page, `b${i}`);
    await tapCard(page, 'bunny');
  } else if (kind === 'shape') {
    for (const id of s.farm.targets) await tapCard(page, id);
  } else {
    await tapCard(page, s.target);
  }
}

// Plays one prompt right, picks the sticker if one is offered, and waits for the next prompt.
async function playFarmPrompt(page, kind) {
  await waitPrompt(page);
  const before = await state(page);
  await solve(page, kind);
  await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, before.sinceSticker, { timeout: 30_000 });
  if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  await page.waitForFunction(() => window.__mithu.state().locked === false, null, { timeout: 30_000 });
}

const enterFarm = async (page) => {
  await page.click('#spot-farm');
  await expect.poll(async () => (await state(page)).screen).toBe('farm');
};

// Intent: approved piece C - the journey extended into the farm: every activity plays, rules hold, nothing leaves the device.
test('Counting Farm journey: all seven activities, misses stay gentle, progress persists, nothing over the network', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await openGame(page);
  await page.waitForTimeout(1000);
  const afterLoad = requests.length;
  await enterFarm(page);
  await shot(page, 'farm-menu');
  await expect(page.locator('#menu button')).toHaveCount(7);

  let first = true;
  for (const kind of farmKinds) {
    await page.click(`#farm-${kind}`);
    await waitPrompt(page);
    await shot(page, `farm-${kind}`);
    if (kind === 'numeral') {
      // two wrong taps: wiggle, then the right numeral glows; nothing scored or red
      const s = await state(page);
      await answerWrong(page);
      await expect.poll(async () => (await state(page)).misses).toBe(1);
      await waitPrompt(page);
      await tapCard(page, s.options.filter((o) => o !== s.target)[1]);
      await expect.poll(async () => (await state(page)).misses).toBe(2);
      await page.waitForTimeout(700);
      await shot(page, 'farm-numeral-glow');
      await waitPrompt(page);
    }
    if (kind === 'feed') {
      const s = await state(page);
      await tapCard(page, 'b0');
      await tapCard(page, 'bunny'); // too few unless she asked for one
      if (s.farm.need > 1) {
        await expect.poll(async () => (await state(page)).farm.misses).toBe(1);
        expect((await state(page)).farm.given).toBe(0);
        await waitPrompt(page);
      }
    }
    await playFarmPrompt(page, kind);
    if (first) { first = false; await shot(page, 'farm-next'); }
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const word of ['score', 'timer', 'lives', 'streak', 'game over', 'wrong', 'incorrect']) expect(text).not.toContain(word);
    await page.click('#back');
    await expect(page.locator('#menu')).toBeVisible();
    expect((await state(page)).screen).toBe('farm');
  }

  // Mithu counted the bananas aloud
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said).toContain('one');

  // seven prompts finished: one sticker after the fifth, and each activity is saved
  const after = await state(page);
  expect(after.stickers).toBe(1);
  expect(after.sinceSticker).toBe(2);
  const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mithu.progress.v1')).subjects).sort());
  expect(saved).toEqual(farmKinds.map((k) => `farm:${k}`).sort());

  // reload keeps the farm progress
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v1')).subjects['farm:numeral'].items);
  expect(Object.keys(kept).length).toBeGreaterThanOrEqual(3);

  const origin = new URL(page.url()).origin;
  expect(requests.slice(afterLoad).filter((u) => !u.startsWith(origin))).toEqual([]);
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  fs.writeFileSync(`${process.env.EVIDENCE ?? '/tmp'}/farm-requests.log`, requests.join('\n'));
});

// Intent: approved piece C - "the parent corner can cap" the number range; numbers she met beyond it never come back.
test('a number range of 10 keeps every numeral card at 10 or below, even when she once met 50', async ({ page }) => {
  const sub = { introduced: [1, 2, 3, 50, 99], items: Object.fromEntries([1, 2, 3, 50, 99].map((n) => [n, { step: 1, seen: 3, right: 2, missed: 1 }])), cycle: [], missStreak: 0, completed: 9, lastId: null };
  await page.addInitScript((s) => {
    localStorage.setItem('mithu.progress.v1', JSON.stringify({ version: 1, subjects: { 'farm:numeral': s }, stickers: [], sinceSticker: 0 }));
    localStorage.setItem('mithu.settings.v1', JSON.stringify({ playMinutes: 0, numberCap: 10 }));
  }, sub);
  await openGame(page);
  await enterFarm(page);
  await page.click('#farm-numeral');
  for (let i = 0; i < 6; i++) {
    await waitPrompt(page);
    const s = await state(page);
    expect(s.options.map(Number).every((n) => n >= 1 && n <= 10)).toBe(true);
    await answerRight(page);
    await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, s.sinceSticker, { timeout: 30_000 });
    if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  }
});
