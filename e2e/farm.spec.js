import { FEED_SCENES, ADD_SCENES } from '../src/data/scenes.js';
import { sceneLine } from '../src/data/variety.js';
import { test, expect } from './base.js';
import fs from 'node:fs';
import { state, openGame, waitPrompt, answerRight, answerWrong, tapCard, enterActivity, playOnePrompt, pickSticker, openParentCorner } from './helpers.js';

// base.js ends speech and clips after 250 ms, but a farm card takes about 1.2 s to grow in and a tap on a
// half-grown card is lost. waitPrompt's cardsReady check covers numeral, compare, add, take and pattern
// rounds; feed and shape rounds have no round to check, so solve waits for the cards it taps (waitCards).

const shot = async (page, name) => {
  // cards grow in over about a second; wait so the picture shows them whole
  if (process.env.EVIDENCE) await page.waitForTimeout(1500);
  if (process.env.EVIDENCE) await page.screenshot({ path: `${process.env.EVIDENCE}/${name}.png` });
};
const farmKinds = ['feed', 'numeral', 'compare', 'add', 'take', 'pattern', 'shape'];

// Gives the bunny the asked number of bananas, or finds every target shape, or taps the right card.
const waitCards = (page, ids) => page.waitForFunction((list) => list.every((id) => window.__mithu.cardReady(id)), ids, { timeout: 30_000 });

async function solve(page, kind) {
  const s = await state(page);
  if (kind === 'feed') {
    await waitCards(page, [...Array(s.farm.need).keys()].map((i) => `b${i}`).concat('bunny'));
    for (let i = 0; i < s.farm.need; i++) await tapCard(page, `b${i}`);
    await tapCard(page, 'bunny');
  } else if (kind === 'shape') {
    await waitCards(page, s.farm.targets);
    for (const id of s.farm.targets) await tapCard(page, id);
  } else {
    await tapCard(page, s.target);
  }
}

// Plays one prompt right, picks the sticker if one is offered, and waits for the next prompt.
async function playFarmPrompt(page, kind) {
  await waitPrompt(page);
  const before = await state(page);
  await solve(page, kind);
  await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, before.sinceSticker, { timeout: 30_000 });
  if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  await page.waitForFunction(() => window.__mithu.state().locked === false, null, { timeout: 30_000 });
}

const enterFarm = async (page) => {
  await page.click('#spot-farm');
  await expect.poll(async () => (await state(page)).screen).toBe('farm');
};

// Intent: approved piece C - the journey extended into the farm: every activity plays, rules hold, nothing leaves the device.
test('Counting Farm journey: all seven activities, misses stay gentle, progress persists, nothing over the network', async ({ page }) => {
  test.setTimeout(420_000); // 8 prompts, each waiting for device speech to finish or time out
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await openGame(page);
  await page.waitForTimeout(1000);
  const afterLoad = requests.length;
  // one Sound Garden prompt first: the sticker count runs across both play spots
  await enterActivity(page, 'pop');
  await playOnePrompt(page);
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await enterFarm(page);
  await shot(page, 'farm-menu');
  await expect(page.locator('#menu button')).toHaveCount(7);

  let first = true;
  for (const kind of farmKinds) {
    await page.click(`#farm-${kind}`);
    await waitPrompt(page);
    await shot(page, `farm-${kind}`);
    if (kind === 'numeral') {
      // two wrong taps: wiggle, then the right numeral glows; nothing scored or red
      const s = await state(page);
      await answerWrong(page);
      await expect.poll(async () => (await state(page)).misses).toBe(1);
      await waitPrompt(page);
      await tapCard(page, s.options.filter((o) => o !== s.target)[1]);
      await expect.poll(async () => (await state(page)).misses).toBe(2);
      await page.waitForTimeout(700);
      await shot(page, 'farm-numeral-glow');
      await waitPrompt(page);
    }
    if (kind === 'feed') {
      // one banana more than asked is always a miss, whatever number the first prompt draws
      const s = await state(page);
      await waitCards(page, [...Array(s.farm.need + 1).keys()].map((i) => `b${i}`).concat('bunny'));
      for (let i = 0; i <= s.farm.need; i++) await tapCard(page, `b${i}`);
      await tapCard(page, 'bunny');
      await expect.poll(async () => (await state(page)).farm.misses).toBe(1);
      expect((await state(page)).farm.given).toBe(0);
      await waitPrompt(page);
    }
    await playFarmPrompt(page, kind);
    if (first) { first = false; await shot(page, 'farm-next'); }
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const word of ['score', 'timer', 'lives', 'streak', 'game over', 'wrong', 'incorrect']) expect(text).not.toContain(word);
    await page.click('#back');
    await expect(page.locator('#menu')).toBeVisible();
    expect((await state(page)).screen).toBe('farm');
  }

  // Mithu counted the bananas aloud
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said).toContain('one');

  // one garden and seven farm prompts: one sticker after the fifth, 3 prompts into the next five
  const after = await state(page);
  expect(after.stickers).toBe(1);
  expect(after.sinceSticker).toBe(3);
  const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mithu.progress.v1')).subjects).sort());
  expect(saved).toEqual([...farmKinds.map((k) => `farm:${k}`), 'phonics'].sort());

  // after a reload the game reads its saved progress back: the sticker and the count toward the next one
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  const reread = await state(page);
  expect(reread.stickers).toBe(1);
  expect(reread.sinceSticker).toBe(3);

  const origin = new URL(page.url()).origin;
  expect(requests.slice(afterLoad).filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  fs.writeFileSync(`${process.env.EVIDENCE ?? '/tmp'}/farm-requests.log`, requests.join('\n'));
});

// A subject she has met only `id` of, saved the way the game saves it.
const seedOnly = (kind, id) => ({ introduced: [id], items: { [id]: { step: 1, seen: 3, right: 2, missed: 1 } }, cycle: [], missStreak: 0, completed: 3, lastId: null, kind });
function seed(page, subjects, settings = { playMinutes: 0 }, language) {
  return page.addInitScript(([subs, sett]) => {
    localStorage.setItem('mithu.progress.v1', JSON.stringify({ version: 1, subjects: subs, stickers: [], sinceSticker: 0 }));
    localStorage.setItem('mithu.settings.v1', JSON.stringify(sett));
  }, [subjects, { ...settings, ...(language ? { language } : {}) }]);
}
// A computer with an on-device voice for each language; speech is logged and ends at once.
const fastVoices = (page) => page.addInitScript(() => {
  speechSynthesis.getVoices = () => [{ name: 'Local Hindi', lang: 'hi-IN', localService: true }, { name: 'Local English', lang: 'en-IN', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), window.__speechMs ?? 20);
});

// Intent: approved piece C - "the parent corner can cap" the number range; numbers she met beyond it never come back.
test('a number range of 10 set in the grown-up corner keeps every numeral card at 10 or below, even when she once met 50', async ({ page }) => {
  const sub = { introduced: [1, 2, 3, 50, 99], items: Object.fromEntries([1, 2, 3, 50, 99].map((n) => [n, { step: 1, seen: 3, right: 2, missed: 1 }])), cycle: [], missStreak: 0, completed: 9, lastId: null };
  await seed(page, { 'farm:numeral': sub });
  await openGame(page);
  expect((await page.evaluate(() => window.__mithu.settings())).numberCap).toBe(100);
  await openParentCorner(page);
  await page.selectOption('#p-cap', '10');
  await page.click('#p-save');
  expect((await page.evaluate(() => window.__mithu.settings())).numberCap).toBe(10);
  await enterFarm(page);
  await page.click('#farm-numeral');
  for (let i = 0; i < 6; i++) {
    await waitPrompt(page);
    const s = await state(page);
    expect(s.options.map(Number).every((n) => n >= 1 && n <= 10)).toBe(true);
    await answerRight(page);
    await page.waitForFunction((b) => window.__mithu.state().sinceSticker !== b, s.sinceSticker, { timeout: 30_000 });
    if (await page.locator('#sticker:not(.hidden) button').count()) await page.locator('#sticker button').first().click();
  }
});

// Intent: approved piece C - "Mithu counts in English, or एक, दो, तीन when the parent picks Hindi".
test('with Hindi picked, Mithu counts bananas in Hindi and uses the singular for one duck', async ({ page }) => {
  await fastVoices(page);
  await seed(page, { 'farm:feed': seedOnly('feed', 2), 'farm:add': seedOnly('add', '1+1') }, { playMinutes: 0 }, 'hi');
  await openGame(page);
  await enterFarm(page);
  await page.click('#farm-feed');
  await waitPrompt(page);
  await waitCards(page, ['b0', 'b1', 'bunny']); // fast stub speech ends before the bananas finish growing in
  // A count said while the next banana is tapped is stopped, as for a child who taps faster than Mithu counts, so each count is awaited.
  await tapCard(page, 'b0');
  await page.waitForFunction(() => window.__mithu.spoken().includes('एक'));
  await tapCard(page, 'b1');
  await page.waitForFunction(() => window.__mithu.spoken().includes('दो'));
  await tapCard(page, 'bunny');
  await page.waitForFunction(() => window.__mithu.state().sinceSticker === 1);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said).toContain('एक');
  expect(said).toContain('दो');
  expect(said.some((x) => FEED_SCENES.some((sc) => x === sc.hi.many))).toBe(true);
  await page.click('#back');
  await page.click('#farm-add');
  await waitPrompt(page);
  expect((await page.evaluate(() => window.__mithu.spoken())).some((x) => ADD_SCENES.some((sc) => x === sceneLine('hi', 'here', sc, 1)))).toBe(true);
});

// Intent: approved plan - "a tablet or phone": the farm plays on a landscape phone and a portrait phone.
for (const [name, size] of [['landscape phone', { width: 844, height: 390 }], ['portrait phone', { width: 390, height: 844 }]]) {
  test(`feeding the bunny and finding shapes work on a ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await seed(page, { 'farm:feed': seedOnly('feed', 5), 'farm:shape': seedOnly('shape', 'circle') });
    await openGame(page);
    await enterFarm(page);
    await page.click('#farm-feed');
    await playFarmPrompt(page, 'feed');
    expect((await state(page)).sinceSticker).toBe(1);
    await page.click('#back');
    await page.click('#farm-shape');
    await playFarmPrompt(page, 'shape');
    expect((await state(page)).sinceSticker).toBe(2);
    await shot(page, `farm-${name.replace(' ', '-')}`);
  });
}

// Intent: approved plan - "a big home button" and tap targets of at least 72 px: on a short phone the farm menu stays in
// one row below Home (Back is hidden while a menu shows), and every pick is at least 72 px.
for (const size of [{ width: 740, height: 300 }, { width: 667, height: 300 }]) {
  test(`the farm menu leaves Home clear on a ${size.width}x${size.height} screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await openGame(page);
    await enterFarm(page);
    const boxes = await page.evaluate(() => [...document.querySelectorAll('#menu button')].map((b) => b.getBoundingClientRect().toJSON()));
    const home = await page.evaluate(() => document.getElementById('home').getBoundingClientRect().toJSON());
    expect(boxes).toHaveLength(7);
    for (const b of boxes) {
      expect(b.width).toBeGreaterThanOrEqual(72);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(size.width);
      expect(b.top).toBeGreaterThanOrEqual(home.bottom);
    }
    // a tap at the middle of Home goes home, not into an activity
    await page.mouse.click(home.x + home.width / 2, home.y + home.height / 2);
    await expect.poll(async () => (await state(page)).screen).toBe('island');
  });
}

// Intent: approved plan kilg-plan-soft-look-and-stickers, Part 1 - on a screen 400 px tall or less the island's play-spot row
// is one row of 72 px buttons; the farm menu rule leaves the Sound Garden buttons at their soft-look width (140 px).
test('on a short phone the island picks are 72 px wide and the Sound Garden picks stay 140 px, even after a visit to the farm', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openGame(page);
  const widths = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => Math.round(b.getBoundingClientRect().width)), sel);
  expect(await widths('#spots button')).toEqual([72, 72, 72]);
  await enterFarm(page);
  await page.click('#home');
  await page.click('#spot-garden');
  await expect.poll(async () => (await state(page)).screen).toBe('garden');
  expect(await widths('#menu button')).toEqual([140, 140, 140, 140]);
});

// Intent: review finding - birds that fly away must not be removed from the next prompt.
test('leaving and re-entering Birds fly while birds are leaving keeps all three birds of the new prompt', async ({ page }) => {
  await fastVoices(page);
  await seed(page, { 'farm:take': seedOnly('take', '3-1') });
  await openGame(page);
  await enterFarm(page);
  await page.click('#farm-take');
  await page.waitForFunction(() => window.__mithu.spoken().some((x) => x.includes('flies away'))); // the last bird is on its way
  // Let the 20 ms stand-in line and the 250 ms clip stand-in end so the first flight really starts before Back is tapped.
  await page.waitForTimeout(300);
  // Speech and clips now last 60 s, but voice.js stops waiting for a clip after 20 s, so the new prompt's own bird
  // starts flying about 20 s after re-entry; the check at 6 s falls before that flight.
  await page.evaluate(() => { window.__speechMs = 60_000; });
  await page.click('#back');
  await page.click('#farm-take');
  // The first flight's removal fires when its animation ends (a second or so of frames); wait well past it.
  await page.waitForTimeout(6000);
  const birds = (await page.evaluate(() => window.__mithu.cardIds())).filter((id) => id.startsWith('v'));
  expect(birds).toEqual(['v0', 'v1', 'v2']);
});
