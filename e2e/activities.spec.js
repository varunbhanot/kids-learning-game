import { PHRASES } from '../src/data/variety.js';
import { test, expect } from './base.js';
import { state, openGame, waitPrompt, answerRight, drawLetter, openParentCorner } from './helpers.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';

// Fifteen introduced sounds, `steady` of them steady, and two stickers, saved the way the game saves them.
function seedProgress(page, steady = 15) {
  const introduced = JOLLY_ORDER.slice(0, 15);
  const items = Object.fromEntries(introduced.map((id, i) => [id, { step: i < steady ? 2 : 1, seen: 4, right: 4, missed: 0 }]));
  const progress = { version: 1, subjects: { phonics: { introduced, items, cycle: [], missStreak: 0, completed: 40, lastId: null } }, stickers: ['🦄', '🌈'], sinceSticker: 0 };
  return page.addInitScript((p) => localStorage.setItem('mithu.progress.v1', JSON.stringify(p)), progress);
}

// The same fifteen sounds as a version 2 save: `steady` of them got it today, each right on `days` different days.
function seedDays(page, steady, days) {
  const introduced = JOLLY_ORDER.slice(0, 15);
  const items = Object.fromEntries(introduced.map((id, i) => [id, i < steady
    ? { step: 2, seen: 4, right: 4, missed: 0, box: 1, due: 0, daysRight: days, lastRightDay: 0, confused: {} }
    : { step: 1, seen: 4, right: 4, missed: 0, box: 0, due: 0, daysRight: 0, lastRightDay: null, confused: {} }]));
  const progress = { version: 2, subjects: { phonics: { introduced, items, cycle: [], missStreak: 0, completed: 40, lastId: null } }, stickers: [], sinceSticker: 0 };
  return page.addInitScript((p) => { if (!localStorage.getItem('mithu.progress.v2')) localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); }, progress);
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
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(PHRASES.en.ispyAsk.some((x) => said.join(' ').includes(x))).toBe(true);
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

test('the blend train is asleep for a new player and tapping it does nothing', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).toHaveClass(/asleep/);
  await page.click('#act-blend');
  expect((await state(page)).screen).toBe('garden');
});

test('with 11 steady sounds out of 15 the blend train is still asleep', async ({ page }) => {
  await seedProgress(page, 11);
  await openGame(page);
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).toHaveClass(/asleep/);
});

// Source: KILG-40 Part 1: the doors count items right on two different days, not two lucky taps on one.
test('12 sounds steady on one day only keep the blend train asleep; on two days it opens', async ({ page }) => {
  await seedDays(page, 12, 1);
  await openGame(page);
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).toHaveClass(/asleep/);
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('mithu.progress.v2')); Object.values(p.subjects.phonics.items).forEach((i) => { if (i.step === 2) i.daysRight = 2; }); localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); });
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.click('#spot-garden');
  await expect(page.locator('#act-blend')).not.toHaveClass(/asleep/);
});

test('with 12 steady sounds the blend train plays a prompt and Home leaves', async ({ page }) => {
  await seedProgress(page, 12);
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
  await expect(page.locator('[data-testid="know-Sound Garden"]')).toContainText('Not played yet');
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
  expect(said[i + 1]).toMatch(/^[a-z-]{2,}$/);
});

// Intent: the blend train says the word before she picks only until every sound of that word is
// recorded; then Mithu says the sounds and names the word after her right tap.
async function recordLetters(page, letters) {
  await page.evaluate(async (letters) => {
    const db = await new Promise((res) => {
      const req = indexedDB.open('mithu-clips', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('clips');
      req.onsuccess = () => res(req.result);
    });
    await new Promise((res) => {
      const tx = db.transaction('clips', 'readwrite');
      letters.forEach((l) => tx.objectStore('clips').put(new Blob([new Uint8Array(64)], { type: 'audio/webm' }), l));
      tx.oncomplete = res;
    });
  }, letters);
  await openParentCorner(page);
  await page.click('#p-save');
}

const wordEntries = (said) => said.filter((x) => /^[a-z]{3}$/.test(x));

test('blend train says the word first while its sounds are not recorded', async ({ page }) => {
  await seedProgress(page);
  await openGame(page);
  await page.click('#spot-garden');
  await page.click('#act-blend');
  await waitPrompt(page);
  const { target } = await state(page);
  expect(wordEntries(await page.evaluate(() => window.__mithu.spoken()))).toContain(target);
});

test('blend train keeps the word back until after the right tap once sounds are recorded', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended?.(), 10); return Promise.resolve(); };
  });
  await seedProgress(page);
  await openGame(page);
  await recordLetters(page, JOLLY_ORDER);
  await page.click('#spot-garden');
  await page.click('#act-blend');
  await waitPrompt(page);
  const { target } = await state(page);
  expect(wordEntries(await page.evaluate(() => window.__mithu.spoken()))).not.toContain(target);
  await answerRight(page);
  await expect.poll(async () => wordEntries(await page.evaluate(() => window.__mithu.spoken()))).toContain(target);
});

// Intent: a word with even one unrecorded sound still gets the word said first.
test('blend train says the word first when one sound of it is not recorded', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended?.(), 10); return Promise.resolve(); };
  });
  await seedProgress(page);
  await openGame(page);
  // every consonant is recorded; every three-letter word still has an unrecorded vowel
  await recordLetters(page, JOLLY_ORDER.filter((l) => !'aeiou'.includes(l)));
  await page.click('#spot-garden');
  await page.click('#act-blend');
  await waitPrompt(page);
  const { target } = await state(page);
  expect(wordEntries(await page.evaluate(() => window.__mithu.spoken()))).toContain(target);
});
