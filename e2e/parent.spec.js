import { PHRASES } from '../src/data/variety.js';
import { test, expect } from './base.js';
import { state, openGame, enterActivity, openParentCorner, waitPrompt, drawLetter, pickSticker } from './helpers.js';

// Intent: approved plan - device voices with a parent recorder; a missing voice is named
// with how to add it. Headless Chromium has no device voices, so the missing-voice help shows.
test('parent corner names a missing voice and a recorded sound replaces the spoken one', async ({ page }) => {
  await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
  await page.addInitScript(() => {
    // Stand-in: a computer with no installed voices (real voices vary per device).
    speechSynthesis.getVoices = () => [];
  });
  await openGame(page);
  await openParentCorner(page);
  await expect(page.locator('[data-testid=voice-help]').first()).toContainText('Manage Voices');
  await expect(page.locator('[data-testid=parent-panel]')).toContainText('No on-device Hindi voice was found');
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

// Intent: plan - "Nothing leaves the device"; review fix - only on-device voices are used, and with no clips and
// no on-device Hindi voice Mithu speaks English so every prompt is still heard.
test('an online-only Hindi voice is never used and Mithu speaks English instead', async ({ page }) => {
  await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
  await page.addInitScript(() => {
    // Stand-in voice list: the only Hindi voice is an online one.
    speechSynthesis.getVoices = () => [{ name: 'Online Hindi', lang: 'hi-IN', localService: false }];
    window.__voicesUsed = [];
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => { window.__voicesUsed.push(u.voice?.name ?? null); speak(u); };
  });
  await openGame(page);
  await openParentCorner(page);
  await expect(page.locator('[data-testid=voice-help]').filter({ hasText: 'Hindi' })).toContainText('No on-device Hindi voice');
  await page.selectOption('#p-lang', 'hi');
  await page.click('#p-save');
  await enterActivity(page, 'pop');
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said.some((x) => /[ऀ-ॿ]/.test(x))).toBe(false);
  expect(PHRASES.en.popAsk.some((x) => said.includes(x))).toBe(true);
  expect(await page.evaluate(() => window.__voicesUsed)).not.toContain('Online Hindi');
});

// Intent: review fix - a recorded sound the browser refuses to play falls back to the spoken sound.
test('a clip the browser refuses to play falls back to the spoken sound', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  });
  await openGame(page);
  await openParentCorner(page);
  for (const l of ['s', 'a', 't']) {
    await page.locator(`.clip[data-letter=${l}] [data-act=rec]`).click();
    await expect(page.locator('[data-testid=parent-note]')).toContainText(`Saved the sound for ${l}`, { timeout: 10_000 });
  }
  await page.click('#p-save');
  await enterActivity(page, 'pop');
  const said = await page.evaluate(() => window.__mithu.spoken());
  const i = said.findIndex((x) => x.startsWith('[clip:'));
  expect(i).toBeGreaterThan(0);
  expect(said[i + 1]).toMatch(/^[sat], as in \w+$/);
});
