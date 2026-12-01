import { test, expect } from '@playwright/test';
import { state, openGame, waitPrompt, answerRight, drawLetter, openParentCorner } from './helpers.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';

// Fifteen steady sounds and two stickers, saved the way the game saves them.
function seedProgress(page) {
  const introduced = JOLLY_ORDER.slice(0, 15);
  const items = Object.fromEntries(introduced.map((id) => [id, { step: 2, seen: 4, right: 4, missed: 0 }]));
  const progress = { version: 1, subjects: { phonics: { introduced, items, cycle: [], missStreak: 0, completed: 40, lastId: null } }, stickers: ['🦄', '🌈'], sinceSticker: 0 };
  return page.addInitScript((p) => localStorage.setItem('mithu.progress.v1', JSON.stringify(p)), progress);
}

const goHome = async (page) => {
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
};

// Intent: approved plan - "a big home button leaves any activity at once"; each Sound Garden activity plays.
test('I spy plays one prompt and Home leaves', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await page.click('#act-ispy');
  await waitPrompt(page);
  await answerRight(page);
  await goHome(page);
});

test('tracing plays one prompt, and Home, Back and the grown-up button stay reachable while a letter is shown', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await page.click('#act-trace');
  await page.waitForFunction(() => window.__mithu.traceBox());
  const letter = await page.evaluate(() => window.__mithu.traceTarget());
  await drawLetter(page, letter);
  await expect.poll(async () => (await state(page)).sinceSticker, { timeout: 15_000 }).toBe(1);
  await page.waitForFunction(() => window.__mithu.traceBox() && window.__mithu.state().locked === false);
  await page.click('#back');
  await expect(page.locator('#menu')).toBeVisible();
  await page.click('#act-trace');
  await page.waitForFunction(() => window.__mithu.traceBox());
  await page.click('#grownup');
  await expect(page.locator('[data-testid=gate-question]')).toBeVisible();
  await page.click('#gate-cancel');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.click('#spot-garden');
  await page.click('#act-trace');
  await page.waitForFunction(() => window.__mithu.traceBox());
  await goHome(page);
});

test('the blend train is asleep at first and opens after 12 steady sounds', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).toHaveClass(/asleep/);
  await page.click('#act-blend');
  expect((await state(page)).screen).toBe('garden');
});

test('with 12 steady sounds the blend train plays a prompt and Home leaves', async ({ page }) => {
  await seedProgress(page);
  await openGame(page);
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).not.toHaveClass(/asleep/);
  await page.click('#act-blend');
  await waitPrompt(page);
  const s = await state(page);
  expect(s.options).toHaveLength(3);
  await answerRight(page);
  await goHome(page);
});

// Intent: approved plan - parent corner reset; settled review finding that the panel and island showed old progress.
test('reset erases the panel counts and the stickers on the island', async ({ page }) => {
  await seedProgress(page);
  await openGame(page);
  expect((await state(page)).stickers).toBe(2);
  expect(await page.evaluate(() => window.__mithu.stickerSprites())).toBe(2);
  await openParentCorner(page);
  await expect(page.locator('[data-testid=parent-panel]')).toContainText('Stickers: 2');
  await page.click('#p-reset');
  await page.click('#p-reset');
  await expect(page.locator('[data-testid=parent-panel]')).toContainText('Stickers: 0');
  await expect(page.locator('[data-testid=parent-panel]')).not.toContainText('Sounds met: s a t i p n');
  await page.click('#p-save');
  expect((await state(page)).stickers).toBe(0);
  expect(await page.evaluate(() => window.__mithu.stickerSprites())).toBe(0);
});

// Intent: review finding - in Hindi mode the joining word goes to the Hindi voice as its own part.
test('Hindi mode says the sound line in three parts', async ({ page }) => {
  await page.addInitScript(() => {
    // Stand-in: a computer with an on-device Hindi voice; speech is logged, not played.
    speechSynthesis.getVoices = () => [{ name: 'Local Hindi', lang: 'hi-IN', localService: true }];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 20);
  });
  await openGame(page);
  await openParentCorner(page);
  await page.selectOption('#p-lang', 'hi');
  await page.click('#p-save');
  await page.click('#spot-garden');
  await page.click('#act-pop');
  await waitPrompt(page);
  const said = await page.evaluate(() => window.__mithu.spoken());
  const i = said.indexOf('जैसे');
  expect(i).toBeGreaterThan(1);
  expect(said[i - 1]).toHaveLength(1);
  expect(said[i + 1]).toMatch(/^[a-z]{3,}$/);
});
