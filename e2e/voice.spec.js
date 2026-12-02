// Intent (approved plan, Sarvam voice part): every fixed line plays a pre-made clip, offline; the device voice
// says only her name and lines without a clip.
import { test, expect } from './base.js';
import { state, openGame, waitPrompt } from './helpers.js';

// The worker answers requests before page.route can see them, so the fallback journeys run without it.
const withoutWorker = { serviceWorkers: 'block' };

const setName = (page, name) => page.addInitScript((n) => {
  if (!localStorage.getItem('mithu.settings.v1')) localStorage.setItem('mithu.settings.v1', JSON.stringify({ name: n }));
}, name);
const deviceSpeech = (page) => page.evaluate(() => window.__silence.spoken.slice());
const played = (page) => page.evaluate(() => window.__mithu.playedClips());

test('the greeting plays clips for its words and the device voice says only her name', async ({ page }) => {
  await setName(page, 'Anya');
  await openGame(page);
  await page.click('#scene');
  await expect.poll(async () => (await played(page)).length).toBe(2);
  expect(await played(page)).toEqual(['en|Hello', 'en|I am Mithu. Where shall we play?']);
  expect(await deviceSpeech(page)).toEqual(['Anya']);
});

test('the clips still play with the network off once the game has loaded', async ({ page, context }) => {
  await openGame(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/?hooks=1');
  await page.waitForFunction(() => window.__mithu);
  await page.click('#scene');
  await expect.poll(async () => (await played(page)).length).toBe(1);
  expect(await played(page)).toEqual(['en|Hello! I am Mithu. Where shall we play?']);
  expect(await deviceSpeech(page)).toEqual([]);
});

test('Akshar Pond speaks Hindi clips on a device with no voices at all', async ({ page }) => {
  // Stand-in: a computer with no installed voices (real voices vary per device).
  await page.addInitScript(() => { speechSynthesis.getVoices = () => []; });
  await openGame(page);
  await page.click('#spot-pond');
  await page.click('#act-catch');
  await waitPrompt(page);
  const keys = await played(page);
  expect(keys.length).toBeGreaterThan(1);
  expect(keys.every((k) => k.startsWith('hi|'))).toBe(true);
  expect(await deviceSpeech(page)).toEqual([]);
});

test.describe('fallbacks', () => {
  test.use(withoutWorker);
  test('a line with no clip falls back to the device voice', async ({ page }) => {
    await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
    await page.addInitScript(() => { speechSynthesis.getVoices = () => [{ name: 'Local English', lang: 'en-IN', localService: true }]; });
    await openGame(page);
    await page.click('#scene');
    await expect.poll(async () => (await deviceSpeech(page)).length).toBe(1);
    expect(await deviceSpeech(page)).toEqual(['Hello! I am Mithu. Where shall we play?']);
    expect(await played(page)).toEqual([]);
  });

  test('a clip that cannot be fetched falls back to the device voice', async ({ page }) => {
    await page.route('**/voice/en/*.mp3', (r) => r.abort());
    await page.addInitScript(() => { speechSynthesis.getVoices = () => [{ name: 'Local English', lang: 'en-IN', localService: true }]; });
    await openGame(page);
    await page.click('#scene');
    await expect.poll(async () => (await deviceSpeech(page)).length).toBe(1);
    expect(await deviceSpeech(page)).toEqual(['Hello! I am Mithu. Where shall we play?']);
    expect(await played(page)).toEqual([]);
  });
});

// Intent (review finding): every other journey fakes playback, so this one lets Chromium really fetch, decode and play
// the clips (muted by the launch flag) and checks each one ends by itself. Speech is still stubbed.
test.describe('real playback', () => {
  test.use({ realMedia: true });
  test('the greeting and a Hindi pond line play to their end in a real media element', async ({ page }) => {
    await page.addInitScript(() => {
      window.__ended = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function wrapped(...a) {
        this.addEventListener('ended', () => window.__ended.push({ duration: this.duration, error: !!this.error }), { once: true });
        return play.apply(this, a);
      };
    });
    await openGame(page);
    await page.click('#scene');
    await expect.poll(() => page.evaluate(() => window.__ended.length), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.click('#spot-pond');
    await page.click('#act-catch');
    await waitPrompt(page);
    const ended = await page.evaluate(() => window.__ended);
    expect(ended.length).toBeGreaterThan(1);
    expect(ended.every((e) => e.duration > 0 && e.duration < 20 && !e.error)).toBe(true);
    expect((await played(page)).some((k) => k.startsWith('hi|'))).toBe(true);
    expect(await deviceSpeech(page)).toEqual([]);
  });
});
