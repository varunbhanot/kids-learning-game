import fs from 'node:fs';
import { test, expect } from './base.js';
import { state, openGame, waitPrompt, answerRight, openParentCorner } from './helpers.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { newItem, dayNumber } from '../src/engine/adaptive.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';
import { MISSION_LEAD } from '../src/data/home.js';
import { missionFor } from '../src/engine/home.js';
import { STRINGS } from '../src/data/strings.js';

// Source: approved plan KILG-47, part island-frame. The island has room for the planned spots, the grown-up
// corner has a learning map by NEP goal, the home idea and goodnight mission, and Mithu suggests one spot a session.
const SHOTS = process.env.EVIDENCE_DIR;
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const ALL = 'story,rainbow,woods,art';

// A save in which the first `n` items of a subject are got and due today.
function dueSave(subjects) {
  const p = freshProgress();
  const today = dayNumber();
  for (const [name, order, n] of subjects) {
    const sub = subjectOf(p, name, order);
    for (const id of order.slice(0, n)) {
      if (!sub.items[id]) { sub.introduced.push(id); sub.items[id] = newItem(); }
      Object.assign(sub.items[id], { step: 2, box: 2, due: today, daysRight: 2 });
    }
  }
  return p;
}
const seed = (page, progress) => page.addInitScript((p) => { localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); }, progress);

// Source: review of the island frame: the labels, not only the buttons, must not run into one another.
async function expectLabelsApart(page) {
  const labels = await page.locator('#spots .lb').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(labels).toHaveLength(7);
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const a = labels[i]; const b = labels[j];
    expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${i} and ${j} overlap`).toBe(true);
  }
  // Circles in one row share a top edge, however long each label is.
  const tops = await page.locator('#spots .icon').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  const rowTops = [...new Set(tops)];
  const expectedRows = Number(await page.locator('#spots').getAttribute('data-rows'));
  expect(rowTops.length, `circle tops ${tops}`).toBe(expectedRows);
}

test('a new island shows the three spots she knows, Rainbow Hill and Wonder Woods, and none of the other planned ones', async ({ page }) => {
  await openGame(page);
  expect((await state(page)).spotButtons).toEqual(['spot-garden', 'spot-pond', 'spot-farm', 'spot-rainbow', 'spot-woods']);
  await shot(page, 'island-3');
});

test('with the planned spots open the island has seven buttons in one row on a wide screen, each tappable, and the places stand on the island', async ({ page }) => {
  await page.goto(`/?hooks=1&open=${ALL}`);
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  expect((await state(page)).spotButtons).toEqual(['spot-garden', 'spot-pond', 'spot-farm', 'spot-story', 'spot-rainbow', 'spot-woods', 'spot-art']);
  expect(await page.locator('#spots').getAttribute('data-rows')).toBe('1');
  const boxes = await page.locator('#spots .pick').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  for (const b of boxes) expect(b.width).toBeGreaterThanOrEqual(72);
  boxes.slice(1).forEach((b, i) => expect(b.left).toBeGreaterThanOrEqual(boxes[i].right));
  await page.waitForTimeout(2200);
  await expectLabelsApart(page);
  await shot(page, 'island-7-wide');

  // Source: approved plan, "each is tapped on the island or picked from the button row". The places behind the
  // garden and pond, and Mithu beside the nest, take taps as the places in front of them do.
  for (const id of ['story', 'rainbow', 'woods', 'art']) {
    const at = await page.evaluate((x) => window.__mithu.spotScreen(x), id);
    await page.mouse.click(at.x, at.y);
    await expect.poll(async () => (await state(page)).screen).toBe(id);
    await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).join(' ')).toContain(id === 'woods' ? STRINGS.en.woodsWelcome : id === 'rainbow' ? STRINGS.en.rainbow.welcome : STRINGS.en.friendSleeping);
    await page.click('#home');
    await expect.poll(async () => (await state(page)).screen).toBe('island');
  }
  // Source: review of the island frame: a tap anywhere on a place's picture, not only its middle, is that place.
  const edges = [['story', 0.55, 1.5], ['story', 0.3, 0.6], ['rainbow', 0.55, 1.0], ['rainbow', -0.55, 1.0]];
  for (const [id, dx, y] of edges) {
    await page.waitForTimeout(1500); // Mithu flies home after a tap; her tail covers part of the nest once she is there
    const at = await page.evaluate(([i, d, h]) => window.__mithu.spotScreen(i, d, h), [id, dx, y]);
    await page.mouse.click(at.x, at.y);
    await expect.poll(async () => (await state(page)).screen, { message: `${id} at ${dx},${y}` }).toBe(id);
    await page.click('#home');
    await expect.poll(async () => (await state(page)).screen).toBe('island');
  }
  // The head of a flower at the back of the garden is the garden, not the place behind it.
  await page.waitForTimeout(1500);
  const back = await page.evaluate(() => window.__mithu.spotScreen('garden', -0.47, 1.59, -2.14));
  await page.mouse.click(back.x, back.y);
  await expect.poll(async () => (await state(page)).screen).toBe('garden');
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  const hellos = async () => (await page.evaluate(() => window.__mithu.spoken())).filter((x) => x === STRINGS.en.hello('')).length;
  const before = await hellos();
  const mithu = await page.evaluate(() => window.__mithu.mithuScreen());
  await page.mouse.click(mithu.x, mithu.y);
  await expect.poll(hellos).toBeGreaterThan(before);
  expect((await state(page)).screen).toBe('island');
});

test('seven buttons make two rows on a phone-wide screen, none under 72 px and none covering the grown-up button', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto(`/?hooks=1&open=${ALL}`);
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  expect(await page.locator('#spots').getAttribute('data-rows')).toBe('2');
  const boxes = await page.locator('#spots .pick').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(boxes).toHaveLength(7);
  for (const b of boxes) { expect(b.width).toBeGreaterThanOrEqual(72); expect(b.left).toBeGreaterThanOrEqual(0); expect(b.right).toBeLessThanOrEqual(600); }
  const g = await page.locator('#grownup').boundingBox();
  for (const b of boxes) expect(b.right <= g.x || b.bottom <= g.y || b.left >= g.x + g.width || b.top >= g.y + g.height).toBe(true);
  await page.waitForTimeout(2200);
  await expectLabelsApart(page);
  await shot(page, 'island-7-narrow');
});

test('Mithu suggests the spot with the most skills due, once a session, and it glows; she still picks', async ({ page }) => {
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6], ['phonics', JOLLY_ORDER, 2]]));
  await openGame(page);
  await page.mouse.click(1000, 150); // the first tap starts Mithu's greeting
  await expect.poll(async () => (await state(page)).suggested).toBe('pond');
  await expect(page.locator('#spot-pond')).toHaveClass(/suggested/);
  await expect(page.locator('#spot-garden')).not.toHaveClass(/suggested/);
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.playedClips())).includes(`en|${STRINGS.en.suggest.pond}`)).toBe(true);
  await shot(page, 'suggestion');
  // she picks another spot, and when she is back the same session does not suggest again
  await page.click('#spot-garden');
  await expect.poll(async () => (await state(page)).screen).toBe('garden');
  const before = (await page.evaluate(() => window.__mithu.playedClips())).filter((x) => x === `en|${STRINGS.en.suggest.pond}`).length;
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.waitForTimeout(1500);
  await expect(page.locator('#spot-pond')).not.toHaveClass(/suggested/);
  expect((await page.evaluate(() => window.__mithu.playedClips())).filter((x) => x === `en|${STRINGS.en.suggest.pond}`).length).toBe(before);
});

test('a new tablet with nothing due gets no suggestion', async ({ page }) => {
  await openGame(page);
  await page.mouse.click(1000, 150);
  await page.waitForTimeout(1500);
  expect((await state(page)).suggested).toBeNull();
  await expect(page.locator('#spots .suggested')).toHaveCount(0);
});

test('a weekly focus set after Mithu has already suggested a spot is suggested at once', async ({ page }) => {
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6]]));
  await openGame(page);
  await page.mouse.click(1000, 150);
  await expect.poll(async () => (await state(page)).suggested).toBe('pond');
  await openParentCorner(page);
  await page.selectOption('#p-focus', 'farm');
  await page.click('#p-save');
  await expect.poll(async () => (await state(page)).suggested).toBe('farm');
  await expect(page.locator('#spot-farm')).toHaveClass(/suggested/);
  await expect(page.locator('#spot-pond')).not.toHaveClass(/suggested/);
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.playedClips())).includes(`en|${STRINGS.en.suggest.farm}`)).toBe(true);
  expect((await page.evaluate(() => window.__mithu.settings())).focus).toBe('farm');
});

test('a first tap on the grown-up button does not spend the suggestion; it comes when the corner closes', async ({ page }) => {
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6]]));
  await openGame(page);
  await page.click('#grownup');
  await page.waitForTimeout(2500);
  expect((await state(page)).suggested).toBeNull();
  expect((await page.evaluate(() => window.__mithu.playedClips())).includes(`en|${STRINGS.en.suggest.pond}`)).toBe(false);
  await page.click('#gate-cancel');
  await expect.poll(async () => (await state(page)).suggested).toBe('pond');
  await expect(page.locator('#spot-pond')).toHaveClass(/suggested/);
});

test('after a prompt the learning map lists the goal, the spot and her sounds; goals for the grown-up show an example; a minute of play shows, and the sunset says the mission', async ({ page }) => {
  test.setTimeout(240_000);
  await openGame(page);
  await openParentCorner(page);
  await page.selectOption('#p-minutes', '1');
  await page.click('#p-save');
  await page.click('#spot-garden');
  await page.click('#act-pop');
  await waitPrompt(page);
  await answerRight(page);
  await page.waitForTimeout(65_000);
  await waitPrompt(page);
  await answerRight(page);
  await expect.poll(async () => (await state(page)).screen, { timeout: 30_000 }).toBe('sleep');
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).includes(MISSION_LEAD.en)).toBe(true);
  const mission = missionFor(await page.evaluate(() => window.__mithu.today())).en;
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).includes(mission)).toBe(true);
  const said = await page.evaluate(() => window.__mithu.spoken());
  expect(said.indexOf(mission)).toBeGreaterThan(said.indexOf(MISSION_LEAD.en));

  await openParentCorner(page);
  const map = page.locator('[data-testid=learning-map]');
  await expect(map.locator('[data-testid=goal-CG-11]')).toContainText('Sound Garden (1 minute in the last 7 days)');
  await expect(map.locator('[data-testid=goal-CG-11]')).toContainText('Learning: sounds: s a t');
  await expect(map.locator('[data-testid=goal-CG-10]')).toContainText('Akshar Pond (0 minutes in the last 7 days)');
  await expect(map.locator('[data-testid=goal-CG-5]')).toContainText('cleans own plate or tiffin after eating');
  await expect(map.locator('[data-testid=goal-CG-5]')).toContainText('Left to you');
  await expect(map.locator('[data-testid=goal-CG-2]')).toContainText('Rainbow Hill (0 minutes in the last 7 days)');
  await expect(map.locator('[data-testid=goal-CG-4]')).toContainText('No play spot for this yet');
  await expect(map.locator('[data-testid=goal-CG-12]')).toContainText('No play spot for this yet'); // the Art and Music corner is not built yet
  await expect(page.locator('[data-testid=home-idea]')).toContainText(/\w/);
  await expect(page.locator('[data-testid=home-mission]')).toContainText(missionFor(dayNumber()).en);
  await page.locator('[data-testid=learning-map]').scrollIntoViewIfNeeded();
  await shot(page, 'learning-map');
  const played = await page.evaluate(() => window.__mithu.state().played);
  expect(Object.values(played)[0].garden).toBeGreaterThanOrEqual(60);

  // with missions off, the corner shows none
  await page.selectOption('#p-missions', 'off');
  await page.click('#p-save');
  expect((await page.evaluate(() => window.__mithu.settings())).missions).toBe(false);
  await openParentCorner(page);
  await expect(page.locator('[data-testid=parent-panel]')).toBeVisible();
  await expect(page.locator('[data-testid=home-mission]')).toHaveCount(0);
});

test('with missions off the sunset says goodnight and no mission', async ({ page }) => {
  test.setTimeout(240_000);
  await openGame(page);
  await openParentCorner(page);
  await page.selectOption('#p-minutes', '1');
  await page.selectOption('#p-missions', 'off');
  await page.click('#p-save');
  await page.click('#spot-garden');
  await page.click('#act-pop');
  await waitPrompt(page);
  await answerRight(page);
  await page.waitForTimeout(65_000);
  await waitPrompt(page);
  await answerRight(page);
  await expect.poll(async () => (await state(page)).screen, { timeout: 30_000 }).toBe('sleep');
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).includes(STRINGS.en.sunset(''))).toBe(true);
  // A clip is logged only when Mithu has finished it, so wait for her to stop before saying no mission came.
  let last = -1;
  await expect.poll(async () => { const n = (await page.evaluate(() => window.__mithu.spoken())).length; const same = n === last; last = n; await page.waitForTimeout(3000); return same; }, { timeout: 90_000 }).toBe(true);
  expect((await page.evaluate(() => window.__mithu.spoken())).includes(MISSION_LEAD.en)).toBe(false);
});

// Source: review of the island frame and the plan's "minutes she played": the grown-up corner opened over a spot
// is not her play.
test('time in the grown-up corner opened over a spot menu is not counted as play', async ({ page }) => {
  await openGame(page);
  await page.click('#spot-garden');
  await page.click('#grownup');
  await page.waitForTimeout(7000);
  const played = await page.evaluate(() => window.__mithu.state().played);
  expect(Object.values(played).reduce((n, day) => n + (day.garden ?? 0), 0)).toBeLessThanOrEqual(2.5);
});

// Source: review of the island frame and the plan's "minutes she played": a tablet left on a spot menu stops counting.
test('a spot menu left without a tap counts about ninety seconds of play and no more', async ({ page }) => {
  await page.clock.install();
  await openGame(page);
  await page.click('#spot-garden');
  // fastForward fires each due timer once, so the five minutes pass in two-second steps without a frame loop per step.
  for (let t = 0; t < 300_000; t += 2000) await page.clock.fastForward(2000);
  const played = await page.evaluate(() => window.__mithu.state().played);
  const seconds = Object.values(played).reduce((n, day) => n + (day.garden ?? 0), 0);
  expect(seconds).toBeGreaterThanOrEqual(80);
  expect(seconds).toBeLessThanOrEqual(100);
});

// Source: review of the island frame: "Once a session Mithu suggests one spot". Saving the corner with an expired
// focus showing as unset is not a new choice, so it leaves the saved focus alone and starts no second suggestion.
test('saving the grown-up corner with an expired focus leaves the focus as it was', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('mithu.settings.v1', JSON.stringify({ focus: 'farm', focusSince: 1 })); });
  await openGame(page);
  await openParentCorner(page);
  await expect(page.locator('#p-focus')).toHaveValue('');
  await page.click('#p-save');
  const s = await page.evaluate(() => window.__mithu.settings());
  expect([s.focus, s.focusSince]).toEqual(['farm', 1]);
});

// Source: review of the island frame: choosing a spot again after its week ran out is a new choice, so Mithu says it
// and the saved start day moves to today, though the spot is the same one as before.
test('picking an expired focus again suggests it at once and starts a fresh week', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('mithu.settings.v1', JSON.stringify({ focus: 'farm', focusSince: 1 })); });
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6]]));
  await openGame(page);
  await page.mouse.click(1000, 150);
  await expect.poll(async () => (await state(page)).suggested).toBe('pond');
  await openParentCorner(page);
  await page.selectOption('#p-focus', 'farm');
  await page.click('#p-save');
  await expect.poll(async () => (await state(page)).suggested).toBe('farm');
  const s = await page.evaluate(() => window.__mithu.settings());
  expect(s.focus).toBe('farm');
  expect(s.focusSince).toBeGreaterThan(1);
});
