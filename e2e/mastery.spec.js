import fs from 'node:fs';
import { test, expect } from './base.js';
import { state, openGame, enterActivity, playOnePrompt, openParentCorner, waitPrompt, tapCard } from './helpers.js';

// Source: KILG-40 Part 1 (mastery-spacing): known means right on several days; the grown-up corner
// shows it; a version 1 save is moved over without loss. Days move with the browser's clock.

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v2')));
const day = (n) => new Date(2026, 5, 1 + n, 10, 0, 0);

// After every fifth prompt Mithu offers a sticker (sinceSticker returns to 0); take it so play goes on.
async function playOne(page) {
  const before = (await state(page)).stickers;
  await playOnePrompt(page);
  if ((await state(page)).sinceSticker !== 0) return;
  await page.locator('#sticker button').first().click();
  await expect.poll(async () => (await state(page)).stickers, { timeout: 15_000 }).toBeGreaterThan(before);
}

async function playUntil(page, ready, max = 60) {
  for (let i = 0; i < max; i++) {
    if (ready(await saved(page))) return;
    await playOne(page);
  }
  expect(ready(await saved(page))).toBe(true);
}

async function startDay(page, n, first) {
  await page.clock.setFixedTime(day(n));
  if (first) await openGame(page);
  else { await page.reload(); await expect.poll(async () => (await state(page)).screen).toBe('island'); }
  await enterActivity(page, 'pop');
}

test('an item is known only after right answers on days 0, 1, 4 and 11', async ({ page }) => {
  test.setTimeout(480_000);
  await startDay(page, 0, true);
  await playUntil(page, (p) => Object.values(p?.subjects.phonics.items ?? {}).some((i) => i.box === 1));
  const items = (await saved(page)).subjects.phonics.items;
  const id = Object.keys(items).find((k) => items[k].box === 1);
  expect(items[id].daysRight).toBe(1);

  // adverse: more right answers on the same day change nothing
  for (let i = 0; i < 8; i++) await playOne(page);
  expect((await saved(page)).subjects.phonics.items[id]).toMatchObject({ box: 1, daysRight: 1 });

  const step = async (n, box) => {
    await startDay(page, n, false);
    await playUntil(page, (p) => p.subjects.phonics.items[id].box >= box, 80);
    const item = (await saved(page)).subjects.phonics.items[id];
    expect(item.box).toBe(box);
  };
  await step(1, 2);
  await step(4, 3);
  expect((await saved(page)).subjects.phonics.items[id].box).toBeLessThan(4);
  await openParentCorner(page);
  await expect(page.locator('[data-testid="know-Sound Garden"]')).not.toContainText(new RegExp(`Known:(?:(?!Learning:).)*\\b${id}\\b`));
  await page.click('#p-save');

  await step(11, 4);
  await openParentCorner(page);
  const garden = page.locator('[data-testid="know-Sound Garden"]');
  await expect(garden).toContainText('Known:');
  const knownText = (await garden.innerText()).replace(/\s+/g, ' ').match(/Known: (.*?) Learning:/)[1];
  expect(knownText.replace('sounds: ', '').split(' ')).toContain(id);
  for (const label of ['Learning:', 'Next up:', 'Often mixed up:']) await expect(garden).toContainText(label);
});

test('a version 1 save is moved over with her stickers, and only a grown-up sees what she knows', async ({ page }) => {
  const v1 = JSON.parse(fs.readFileSync(new URL('../tests/fixtures/simulated-v1-save.json', import.meta.url), 'utf8'));
  await page.addInitScript((p) => { if (!localStorage.getItem('mithu.progress.v2') && !localStorage.getItem('mithu.seeded')) { localStorage.setItem('mithu.progress.v1', JSON.stringify(p)); localStorage.setItem('mithu.seeded', '1'); } }, v1);
  await page.clock.setFixedTime(day(0));
  await openGame(page);
  const now = await saved(page);
  expect(now.version).toBe(2);
  expect((await state(page)).stickers).toBe(v1.stickers.length);
  expect(now.stickers).toEqual(v1.stickers);
  const steadyBefore = Object.entries(v1.subjects.phonics.items).filter(([, i]) => i.step === 2).map(([k]) => k);
  expect(steadyBefore.length).toBeGreaterThan(0);
  for (const id of steadyBefore) expect(now.subjects.phonics.items[id]).toMatchObject({ box: 1, step: 2 });
  expect(await page.locator('body').innerText()).not.toMatch(/Known|Learning|Often mixed up/);

  await openParentCorner(page);
  for (const spot of ['Sound Garden', 'Akshar Pond', 'Counting Farm']) {
    const box = page.locator(`[data-testid="know-${spot}"]`);
    for (const label of ['Known:', 'Learning:', 'Next up:', 'Often mixed up:']) await expect(box).toContainText(label);
  }
  const learning = (await page.locator('[data-testid="know-Sound Garden"]').innerText()).replace(/\s+/g, ' ').match(/Learning: (.*?) Next up:/)[1];
  expect(learning.replace('sounds: ', '').split(' ')).toContain(v1.subjects.phonics.introduced[0]);
});

// Source: KILG-48 review of KILG-40 Part 1: the path from a real wrong tap to "Often mixed up" is shown in the built app.
test('a card tapped by mistake more than once shows under Often mixed up, for a grown-up only', async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.setFixedTime(day(0));
  await openGame(page);
  await enterActivity(page, 'pop');
  const pairCounts = () => page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('mithu.progress.v2'));
    const items = p?.subjects.phonics.items ?? {};
    const pairs = {};
    for (const [id, it] of Object.entries(items)) for (const [other, n] of Object.entries(it.confused ?? {})) {
      const k = [id, other].sort().join(' and ');
      pairs[k] = (pairs[k] ?? 0) + n;
    }
    return pairs;
  });
  const mixedPair = async () => Object.entries(await pairCounts()).find(([, n]) => n >= 2)?.[0];

  for (let i = 0; i < 40 && !(await mixedPair()); i++) {
    await waitPrompt(page);
    const s = await state(page);
    const before = s.stickers;
    // the same wrong card every time for one target, so a pair repeats
    await tapCard(page, [...s.options].filter((o) => o !== s.target).sort()[0]);
    await waitPrompt(page);
    await playOnePrompt(page);
    if ((await state(page)).sinceSticker === 0) {
      await page.locator('#sticker button').first().click();
      await expect.poll(async () => (await state(page)).stickers, { timeout: 15_000 }).toBeGreaterThan(before);
    }
  }
  const pair = await mixedPair();
  expect(pair).toBeTruthy();

  expect(await page.locator('body').innerText()).not.toMatch(/Often mixed up/);
  await page.evaluate(() => window.__mithu.state());
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await openParentCorner(page);
  const garden = page.locator('[data-testid="know-Sound Garden"]');
  const text = (await garden.innerText()).replace(/\s+/g, ' ');
  expect(text).not.toContain('Often mixed up: nothing yet');
  expect(text.match(/Often mixed up: (.*)$/)[1]).toContain(pair);
  if (process.env.SHOT) await garden.screenshot({ path: process.env.SHOT });
});
