// Intent (approved plan, Sarvam voice part): every fixed line plays a pre-made clip, offline; the device voice
// says only her name and lines without a clip.
import { test, expect } from './base.js';
import { state, openGame, waitPrompt } from './helpers.js';

// The worker answers requests before page.route can see them, so the fallback journeys run without it.
const withoutWorker = { serviceWorkers: 'block' };

const setName = (page, name) => page.addInitScript((n) => {
  if (!localStorage.getItem('mithu.settings.v1')) localStorage.setItem('mithu.settings.v1', JSON.stringify({ name: n }));
}, name);
// A computer with one English voice; the utterance stand-in accepts it (the real class refuses a plain object).
const englishVoice = (page) => page.addInitScript(() => {
  speechSynthesis.getVoices = () => [{ name: 'Local English', lang: 'en-IN', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
});
const deviceSpeech = (page) => page.evaluate(() => window.__silence.spoken.slice());
const played = (page) => page.evaluate(() => window.__mithu.playedClips());

test('the greeting plays clips for its words and the device voice says only her name', async ({ page }) => {
  await setName(page, 'Anya');
  await openGame(page);
  await page.click('#scene', { position: { x: 4, y: 4 } });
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
  await page.click('#scene', { position: { x: 4, y: 4 } });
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
  // the island's English greeting plays on the first tap, before the pond opens
  expect(keys.filter((k) => !k.startsWith('en|Hello')).every((k) => k.startsWith('hi|'))).toBe(true);
  expect(await deviceSpeech(page)).toEqual([]);
});

test.describe('fallbacks', () => {
  test.use(withoutWorker);
  test('a line with no clip falls back to the device voice', async ({ page }) => {
    await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
    await englishVoice(page);
    await openGame(page);
    await page.click('#scene', { position: { x: 4, y: 4 } });
    await expect.poll(async () => (await deviceSpeech(page)).length).toBe(1);
    expect(await deviceSpeech(page)).toEqual(['Hello! I am Mithu. Where shall we play?']);
    expect(await played(page)).toEqual([]);
  });

  test('a clip that cannot be fetched falls back to the device voice', async ({ page }) => {
    await page.route('**/voice/en/*.mp3', (r) => r.abort());
    await englishVoice(page);
    await openGame(page);
    await page.click('#scene', { position: { x: 4, y: 4 } });
    await expect.poll(async () => (await deviceSpeech(page)).length).toBe(1);
    expect(await deviceSpeech(page)).toEqual(['Hello! I am Mithu. Where shall we play?']);
    expect(await played(page)).toEqual([]);
  });
});

// Intent (review finding): every other journey fakes playback, so this one lets Chromium really fetch and decode the
// clips (muted by the launch flag) and checks each starts playing with a real length and no error. Speech is still
// stubbed. The launch flag also stops the audio clock, so currentTime never advances and an ended event cannot be seen here.
test.describe('real playback', () => {
  test.use({ realMedia: true });
  test('the greeting and a Hindi pond line start playing in a real media element', async ({ page }) => {
    await page.addInitScript(() => {
      window.__started = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function wrapped(...a) {
        this.addEventListener('playing', () => window.__started.push({ duration: this.duration, error: !!this.error }), { once: true });
        return play.apply(this, a);
      };
    });
    await openGame(page);
    await page.click('#scene', { position: { x: 4, y: 4 } });
    await expect.poll(() => page.evaluate(() => window.__started.length), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.click('#spot-pond');
    await page.click('#act-catch');
    await expect.poll(() => page.evaluate(() => window.__started.length), { timeout: 20_000 }).toBeGreaterThan(1);
    const started = await page.evaluate(() => window.__started);
    expect(started.every((e) => e.duration > 0 && e.duration < 20 && !e.error)).toBe(true);
    expect((await played(page)).some((k) => k.startsWith('hi|'))).toBe(true);
    expect(await deviceSpeech(page)).toEqual([]);
  });

  // Adverse case: a clip that is not valid audio fails to decode in a real media element (no audio clock needed), and the
  // line falls to the device voice, the path a browser refusing a clip takes.
  test.describe('a clip that is not audio', () => {
    test.use({ serviceWorkers: 'block' });
    test('falls back to the device voice for the whole line', async ({ page }) => {
      await englishVoice(page);
      await page.route('**/voice/en/*.mp3', (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'this is not audio' }));
      await openGame(page);
      await page.click('#scene', { position: { x: 4, y: 4 } });
      await expect.poll(async () => (await deviceSpeech(page)).length).toBe(1);
      expect(await deviceSpeech(page)).toEqual(['Hello! I am Mithu. Where shall we play?']);
    });
  });
});
