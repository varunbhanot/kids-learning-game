import { expect } from '@playwright/test';
import { guidePoints } from '../src/activities/trace.js';

export const state = (page) => page.evaluate(() => window.__mithu.state());

export async function openGame(page) {
  await page.goto('/?hooks=1');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
}

export async function enterActivity(page, name = 'pop') {
  await page.click('#spot-garden');
  await page.click(`#act-${name}`);
  await waitPrompt(page);
}

// A prompt is ready once Mithu has finished asking and every card has finished popping in, so a tap lands on it.
export async function waitPrompt(page) {
  await page.waitForFunction(() => {
    const s = window.__mithu.state();
    return s.target && s.locked === false && window.__mithu.cardsReady();
  }, null, { timeout: 30_000 });
}

export async function tapCard(page, id) {
  const p = await page.evaluate((i) => window.__mithu.card(i), id);
  await page.mouse.click(p.x, p.y);
}

export async function answerRight(page) {
  const s = await state(page);
  await tapCard(page, s.target);
  await page.waitForFunction((before) => {
    const n = window.__mithu.state();
    return n.locked === true || n.target !== before || n.screen === 'sleep';
  }, s.target);
}

export async function answerWrong(page) {
  const s = await state(page);
  const wrong = s.options.find((o) => o !== s.target);
  await tapCard(page, wrong);
  return wrong;
}

export async function playOnePrompt(page) {
  await waitPrompt(page);
  const before = await state(page);
  await answerRight(page);
  await page.waitForFunction((b) => {
    const n = window.__mithu.state();
    return n.screen === 'sleep' || n.sinceSticker !== b.sinceSticker || document.querySelector('[data-testid=stickers]:not(.hidden)') && !document.getElementById('sticker').classList.contains('hidden');
  }, before, { timeout: 30_000 });
}

export async function pickSticker(page) {
  await page.locator('#sticker button').first().click();
  await expect.poll(async () => (await state(page)).stickers).toBeGreaterThan(0);
}

// `fraction` of the guide is drawn, from its start.
export async function drawLetter(page, letter, fraction = 1) {
  const box = await page.evaluate(() => window.__mithu.traceBox());
  const toScreen = ([x, y]) => [box.rect.left + ((box.pad + x * box.span) / box.size) * box.rect.width, box.rect.top + ((box.pad + y * box.span) / box.size) * box.rect.height];
  const all = guidePoints(letter);
  const pts = all.slice(0, Math.max(2, Math.floor(all.length * fraction))).map(toScreen);
  await page.mouse.move(...pts[0]);
  await page.mouse.down();
  for (const p of pts) await page.mouse.move(...p);
  await page.mouse.up();
}

export async function openParentCorner(page, answerWrongFirst = false) {
  await page.click('#grownup');
  const q = await page.locator('[data-testid=gate-question]').innerText();
  const [, a, b] = q.match(/(\d+) \+ (\d+)/);
  if (answerWrongFirst) {
    await page.fill('#gate-answer', String(Number(a) + Number(b) + 1));
    await page.click('#gate-go');
    await expect(page.locator('[data-testid=gate-msg]')).toContainText('Not quite');
    await expect(page.locator('[data-testid=parent-panel]')).toHaveCount(0);
  }
  await page.fill('#gate-answer', String(Number(a) + Number(b)));
  await page.click('#gate-go');
  await expect(page.locator('[data-testid=parent-panel]')).toBeVisible();
}
