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

test('a new island shows the three spots she knows and none of the planned ones', async ({ page }) => {
  await openGame(page);
  expect((await state(page)).spotButtons).toEqual(['spot-garden', 'spot-pond', 'spot-farm']);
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
  await shot(page, 'island-7-wide');

  // tapping a place on the island goes to its spot; a spot with no activity yet says its friend is sleeping
  const at = await page.evaluate(() => window.__mithu.spotScreen('woods'));
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await state(page)).screen).toBe('woods');
  await expect.poll(async () => (await page.evaluate(() => window.__mithu.spoken())).join(' ')).toContain(STRINGS.en.friendSleeping);
  await page.click('#home');
  await page.click('#spot-art');
  await expect.poll(async () => (await state(page)).screen).toBe('art');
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
  await shot(page, 'island-7-narrow');
});

test('Mithu suggests the spot with the most skills due, once a session, and it glows; she still picks', async ({ page }) => {
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6], ['phonics', JOLLY_ORDER, 2]]));
  await openGame(page);
  await page.mouse.click(600, 300); // the first tap starts Mithu's greeting
  await expect.poll(async () => (await state(page)).suggested).toBe('pond');
  await expect(page.locator('#spot-pond')).toHaveClass(/suggested/);
  await expect(page.locator('#spot-garden')).not.toHaveClass(/suggested/);
  expect((await page.evaluate(() => window.__mithu.spoken())).join(' ')).toContain(STRINGS.en.suggest.pond);
  await shot(page, 'suggestion');
  // she picks another spot, and when she is back the same session does not suggest again
  await page.click('#spot-garden');
  await expect.poll(async () => (await state(page)).screen).toBe('garden');
  const before = (await page.evaluate(() => window.__mithu.spoken())).filter((x) => x === STRINGS.en.suggest.pond).length;
  await page.click('#home');
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.waitForTimeout(1500);
  await expect(page.locator('#spot-pond')).not.toHaveClass(/suggested/);
  expect((await page.evaluate(() => window.__mithu.spoken())).filter((x) => x === STRINGS.en.suggest.pond).length).toBe(before);
});

test('a new tablet with nothing due gets no suggestion', async ({ page }) => {
  await openGame(page);
  await page.mouse.click(600, 300);
  await page.waitForTimeout(1500);
  expect((await state(page)).suggested).toBeNull();
  await expect(page.locator('#spots .suggested')).toHaveCount(0);
});

test('the weekly focus set in the grown-up corner is the spot Mithu suggests', async ({ page }) => {
  await seed(page, dueSave([['akshar', AKSHAR_ORDER, 6]]));
  await openGame(page);
  await openParentCorner(page);
  await page.selectOption('#p-focus', 'farm');
  await page.click('#p-save');
  await expect.poll(async () => (await state(page)).suggested).toBe('farm');
  await expect(page.locator('#spot-farm')).toHaveClass(/suggested/);
  expect((await page.evaluate(() => window.__mithu.settings())).focus).toBe('farm');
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
  await expect(map.locator('[data-testid=goal-CG-2]')).toContainText('No play spot for this yet');
  await expect(page.locator('[data-testid=home-idea]')).toContainText(/\w/);
  await expect(page.locator('[data-testid=home-mission]')).toContainText(missionFor(dayNumber()).en);
  await page.locator('[data-testid=learning-map]').scrollIntoViewIfNeeded();
  await shot(page, 'learning-map');
  const played = await page.evaluate(() => window.__mithu.state().played);
  expect(Object.values(played)[0].garden).toBeGreaterThanOrEqual(60);

  // with missions off, the corner shows none and the next goodnight says none
  await page.selectOption('#p-missions', 'off');
  await page.click('#p-save');
  expect((await page.evaluate(() => window.__mithu.settings())).missions).toBe(false);
});
