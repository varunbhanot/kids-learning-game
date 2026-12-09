import { readFileSync } from 'node:fs';
import { test, expect } from './base.js';
import { openGame, state, enterActivity, playOnePrompt } from './helpers.js';
import { STICKERS, stickerName } from '../src/data/stickers.js';
import { STRINGS } from '../src/data/strings.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { pickNext, recordPrompt, dayNumber } from '../src/engine/adaptive.js';
import { JOLLY_ORDER, BLEND_WORDS } from '../src/data/phonics.js';

// Intent: approved plan kilg-plan-soft-look-and-stickers, Part 2 - the picker offers stickers she lacks and Mithu names the pick;
// the 📖 book on the island holds every saved sticker, newest first, with no counts and no empty places, a tap wiggles and
// names one, 🏝️ closes it; her old save carries over.
const seed = (page, stickers, extra = {}) => page.addInitScript(([st, more]) => {
  // A version 1 save, so every journey here also covers the migration to version 2.
  localStorage.setItem('mithu.progress.v1', JSON.stringify({ version: 1, subjects: {}, stickers: st, sinceSticker: more.since ?? 0 }));
  if (more.language) localStorage.setItem('mithu.settings.v1', JSON.stringify({ language: more.language, playMinutes: 0 }));
}, [stickers, extra]);

test('after five prompts the picker offers three stickers she lacks; the pick is saved and Mithu names it', async ({ page }) => {
  const owned = STICKERS.slice(0, 14);
  await seed(page, owned, { since: 4 });
  await openGame(page);
  await enterActivity(page, 'pop');
  await playOnePrompt(page);
  const offered = await page.locator('#sticker button').evaluateAll((bs) => bs.map((b) => b.dataset.sticker));
  expect(offered).toHaveLength(3);
  offered.forEach((s) => expect(owned).not.toContain(s));
  const pick = offered[1];
  await page.locator(`#sticker button[data-sticker="${pick}"]`).click();
  await expect.poll(async () => (await state(page)).stickers).toBe(15);
  await expect.poll(() => page.evaluate(() => window.__mithu.playedClips())).toContain(`en|${stickerName(pick, 'en')}`);
  // the name, then "It looks lovely", before the next question opens
  await expect.poll(() => page.evaluate(() => window.__mithu.playedClips())).toContain(`en|${STRINGS.en.stickerPlaced}`);
  const played = await page.evaluate(() => window.__mithu.playedClips());
  expect(played.lastIndexOf(`en|${STRINGS.en.stickerPlaced}`)).toBe(played.lastIndexOf(`en|${stickerName(pick, 'en')}`) + 1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v2')).stickers.at(-1))).toBe(pick);
});

test('a save that already holds all 96 still gets three to choose from', async ({ page }) => {
  await seed(page, STICKERS, { since: 4 });
  await openGame(page);
  await enterActivity(page, 'pop');
  await playOnePrompt(page);
  await expect(page.locator('#sticker button')).toHaveCount(3);
});

test('the book finds all 60 stickers, newest first, with no counts; a tap wiggles and names one; the island button closes it', async ({ page }) => {
  const saved = [...STICKERS.slice(0, 30), ...STICKERS.slice(60, 90)];
  await seed(page, saved);
  await openGame(page);
  await page.click('#book');
  const tiles = page.locator('#bookview .tile');
  await expect(tiles).toHaveCount(60);
  expect(await tiles.evaluateAll((ts) => ts.map((t) => t.dataset.sticker))).toEqual([...saved].reverse());
  // no counts, captions or empty places: a tile holds only its picture
  expect(await tiles.evaluateAll((ts) => ts.every((t) => t.textContent === t.dataset.sticker))).toBe(true);
  await tiles.nth(59).scrollIntoViewIfNeeded();
  await tiles.nth(59).click();
  await expect(tiles.nth(59)).toHaveClass(/wiggle/);
  await expect.poll(() => page.evaluate(() => window.__mithu.playedClips())).toContain(`en|${stickerName(saved[0], 'en')}`);
  await page.click('#book-close');
  await expect(page.locator('#bookview')).toBeHidden();
  await expect(page.locator('#spots')).toBeVisible();
});

test('the book names a sticker in Hindi when the grown-up picks Hindi', async ({ page }) => {
  await seed(page, ['🦄', '🐄'], { language: 'hi' });
  await page.goto('/?hooks=1');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.click('#book');
  await page.locator('#bookview .tile').first().click();
  await expect.poll(() => page.evaluate(() => window.__mithu.spoken())).toContain(stickerName('🐄', 'hi'));
});

test('the 📖 button shows on the island only, and the old 48-sticker save is all in the book', async ({ page }) => {
  await seed(page, Array.from({ length: 48 }, (_, i) => STICKERS[i % 16]));
  await openGame(page);
  await expect(page.locator('#book')).toBeVisible();
  const [bk, sp] = await Promise.all([page.locator('#book').boundingBox(), page.locator('#spots').boundingBox()]);
  expect(bk.y + bk.height).toBeLessThan(sp.y);
  await page.click('#spot-garden');
  await expect(page.locator('#book')).toBeHidden();
  await page.click('#home');
  await page.click('#book');
  await expect(page.locator('#bookview .tile')).toHaveCount(48);
});

test.describe('slow clip', () => {
  // The offline worker answers requests before page.route sees them, so without this the clip would not be slowed.
  test.use({ serviceWorkers: 'block' });

  // Intent: review of this change - a line stopped while its clip is still loading must not start over the newer line,
  // so two quick taps in the book say only the second sticker's name.
  test('two quick taps in the book say only the second name, even when the first clip is slow to load', async ({ page }) => {
    await seed(page, ['🦄', '🐄']);
    // Only the first tapped sticker's clip is slow, so the second tap lands while it is still loading however long the clicks take.
    const slow = JSON.parse(readFileSync('public/voice/manifest.json', 'utf8')).clips[`en|${stickerName('🐄', 'en')}`];
    await page.route(`**/voice/${slow}`, async (route) => {
      await new Promise((r) => setTimeout(r, 8000));
      await route.continue();
    });
    await openGame(page);
    await page.click('#book');
    const before = await page.evaluate(() => window.__mithu.playedClips().length);
    // dispatchEvent skips Playwright's wait for a stable tile, so the two taps are quick however busy the machine is
    await page.locator('#bookview .tile').nth(0).dispatchEvent('click'); // newest first: 🐄
    await page.locator('#bookview .tile').nth(1).dispatchEvent('click'); // 🦄
    await expect.poll(() => page.evaluate(() => window.__mithu.playedClips())).toContain(`en|${stickerName('🦄', 'en')}`);
    await page.waitForTimeout(9000);
    const played = (await page.evaluate(() => window.__mithu.playedClips())).slice(before);
    expect(played).not.toContain(`en|${stickerName('🐄', 'en')}`);
  });
});

// Intent: review of this change - the island-only line "something new woke up" must not be said inside the book,
// and is said once she is back on the island.
test('a rung that woke is announced on the island, not inside the open book', async ({ page }) => {
  const progress = freshProgress();
  progress.stickers = ['🦄'];
  const learn = (name, order) => {
    const sub = subjectOf(progress, name, order);
    let s = 5;
    const rng = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (const day of [dayNumber() - 3, dayNumber() - 2]) {
      const seen = new Set();
      for (let i = 0; i < 6000 && !order.every((id) => seen.has(id) && sub.items[id]); i++) {
        const { id } = pickNext(sub, rng, day);
        recordPrompt(sub, id, 0, order, { day });
        seen.add(id);
      }
    }
  };
  learn('phonics', JOLLY_ORDER);
  learn('blend', BLEND_WORDS.map((w) => w.word));
  await page.addInitScript((p) => { if (!localStorage.getItem('mithu.progress.v2')) localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); }, progress);
  await openGame(page);
  const woke = STRINGS.en.woke.garden;
  const spoken = () => page.evaluate(() => window.__mithu.spoken());
  await page.mouse.click(600, 120); // the first touch starts the hello; the woke line follows it
  await page.locator('#book').dispatchEvent('click');
  await page.waitForTimeout(6000);
  expect(await spoken()).not.toContain(woke);
  await page.locator('#book-close').dispatchEvent('click');
  await expect.poll(async () => (await spoken()).includes(woke)).toBe(true);
});
