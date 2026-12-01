import { test, expect } from '@playwright/test';
import { state, openGame, enterActivity, openParentCorner, waitPrompt, drawLetter, pickSticker } from './helpers.js';

// Intent: approved plan - device voices with a parent recorder; a missing voice is named
// with how to add it. Headless Chromium has no device voices, so the missing-voice help shows.
test('parent corner names a missing voice and a recorded sound replaces the spoken one', async ({ page }) => {
  await page.addInitScript(() => {
    // Stand-in: a computer with no installed voices (real voices vary per device).
    speechSynthesis.getVoices = () => [];
  });
  await openGame(page);
  await openParentCorner(page);
  await expect(page.locator('[data-testid=voice-help]').first()).toContainText('Manage Voices');
  for (const l of ['s', 'a', 't']) {
    await page.locator(`.clip[data-letter=${l}] [data-act=rec]`).click();
    await expect(page.locator('[data-testid=parent-note]')).toContainText(`Saved the sound for ${l}`, { timeout: 10_000 });
    await expect(page.locator(`.clip[data-letter=${l}] [data-act=play]`)).toBeVisible();
  }
  await page.click('#p-save');
  await enterActivity(page, 'pop');
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said.some((x) => x.startsWith('[clip:'))).toBe(true);
  expect(said.join(' ')).not.toContain('as in');
});

test('a recorded sound can be deleted again', async ({ page }) => {
  await openGame(page);
  await openParentCorner(page);
  await page.locator('.clip[data-letter=s] [data-act=rec]').click();
  await expect(page.locator('.clip[data-letter=s] [data-act=del]')).toBeVisible({ timeout: 10_000 });
  await page.locator('.clip[data-letter=s] [data-act=del]').click();
  await expect(page.locator('.clip[data-letter=s] [data-act=play]')).toHaveCount(0);
});

// Intent: approved plan - finger tracing of lowercase letters with generous tolerance,
// and it counts toward the sticker like any prompt.
test('tracing a letter with a finger completes it', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await page.click('#act-trace');
  await page.waitForFunction(() => window.__mithu.traceBox());
  const letter = await page.evaluate(() => window.__mithu.traceTarget());
  const before = (await state(page)).sinceSticker;
  await drawLetter(page, letter);
  await expect.poll(async () => (await state(page)).sinceSticker, { timeout: 15_000 }).toBe(before + 1);
});

// Intent: adverse case in the approved plan - a denied microphone shows a plain message and breaks nothing.
test('a denied microphone shows a plain message', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await openGame(page);
  await openParentCorner(page);
  await page.locator('.clip[data-letter=s] [data-act=rec]').click();
  await expect(page.locator('[data-testid=parent-note]')).toContainText('microphone is not available');
  await expect(page.locator('.clip[data-letter=s] [data-act=play]')).toHaveCount(0);
});
