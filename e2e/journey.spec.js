import { test, expect } from '@playwright/test';
import { state, openGame, enterActivity, waitPrompt, answerRight, answerWrong, playOnePrompt, pickSticker, openParentCorner, tapCard } from './helpers.js';
import fs from 'node:fs';

const shot = async (page, name) => {
  if (process.env.EVIDENCE) await page.screenshot({ path: `${process.env.EVIDENCE}/${name}.png` });
};

// Intent: the approved piece A journey - open, enter the garden, one wrong and one right
// answer, a sticker after 5, the grown-up gate, play length, wind-down, nothing over the network.
test('Sound Garden journey: play, sticker, gate, wind-down, offline after load', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await openGame(page);
  await page.waitForTimeout(1000);
  const afterLoad = requests.length;
  await shot(page, 'island');

  await enterActivity(page, 'pop');
  await shot(page, 'pop-start');

  // two misses on the first prompt: wiggle, then the glow; never anything red or counted
  const first = await state(page);
  await answerWrong(page);
  await expect.poll(async () => (await state(page)).misses).toBe(1);
  await page.waitForTimeout(300);
  await shot(page, 'miss-wiggle');
  await waitPrompt(page);
  const wrongTwo = (await state(page)).options.filter((o) => o !== first.target)[1];
  await tapCardById(page, wrongTwo);
  await expect.poll(async () => (await state(page)).misses).toBe(2);
  await page.waitForTimeout(800);
  await shot(page, 'glow-after-two');
  const text = (await page.locator('body').innerText()).toLowerCase();
  for (const word of ['score', 'timer', 'lives', 'streak', 'game over', 'wrong', 'incorrect']) expect(text).not.toContain(word);
  expect(await page.locator('#ui *').evaluateAll((els) => els.filter((e) => /rgb\(2[0-9]{2}, [0-4]?[0-9], [0-4]?[0-9]\)/.test(getComputedStyle(e).backgroundColor)).length)).toBe(0);
  await waitPrompt(page);
  await answerRight(page);

  // four more answered right: the sticker after 5 prompts
  for (let i = 0; i < 4; i++) await playOnePrompt(page);
  await expect(page.locator('[data-testid=stickers]')).toBeVisible();
  await shot(page, 'sticker-choice');
  await pickSticker(page);
  expect((await state(page)).stickers).toBe(1);

  // grown-up gate, then a 1 minute play length
  await openParentCorner(page, true);
  await shot(page, 'parent-corner');
  await page.selectOption('#p-minutes', '1');
  await page.click('#p-save');
  expect((await page.evaluate(() => window.__mithu.settings())).playMinutes).toBe(1);

  // wind-down waits for the end of the round: after a minute, mid-prompt she is not interrupted
  await enterActivity(page, 'pop');
  await page.waitForTimeout(65_000);
  expect((await state(page)).screen).toBe('activity:pop');
  await answerRight(page);
  await expect.poll(async () => (await state(page)).screen, { timeout: 30_000 }).toBe('sleep');
  await page.waitForTimeout(3500);
  await shot(page, 'sunset');

  // the grown-up button still works under the sunset, and wakes the island
  await openParentCorner(page);
  await page.click('#p-wake');
  await expect(page.locator('[data-testid=parent-note]')).toContainText('awake');
  await page.click('#p-save');
  await expect.poll(async () => (await state(page)).asleep).toBe(false);
  await expect.poll(async () => (await state(page)).screen).toBe('island');

  // reload: progress, sticker and settings persist; the island is awake again
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  const after = await state(page);
  expect(after.stickers).toBe(1);
  expect(after.introduced.length).toBeGreaterThanOrEqual(3);
  expect((await page.evaluate(() => window.__mithu.settings())).playMinutes).toBe(1);

  // nothing left the device after the first load
  const origin = new URL(page.url()).origin;
  expect(requests.slice(afterLoad).filter((u) => !u.startsWith(origin))).toEqual([]);
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  fs.writeFileSync(`${process.env.EVIDENCE ?? '/tmp'}/requests.log`, requests.join('\n'));
});

async function tapCardById(page, id) { await tapCard(page, id); }
