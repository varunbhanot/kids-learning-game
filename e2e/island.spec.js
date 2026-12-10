import fs from 'node:fs';
import { test, expect } from './base.js';
import { state, openGame, enterActivity, answerRight } from './helpers.js';
import { freshProgress } from '../src/engine/progress.js';
import { createSubject, newItem, dayNumber } from '../src/engine/adaptive.js';
import { JOLLY_ORDER } from '../src/data/phonics.js';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { farmOrder, FARM_KINDS } from '../src/engine/numeracy.js';

// Source: KILG-40 Part 4 (island-grows): a bud when she gets an item, a bloom when she knows it, never shrinking
// and never showing counts; Mithu points out a new bloom at most once a session.
const SHOTS = process.env.EVIDENCE_DIR;
const DAY = new Date(2026, 5, 1, 10, 0, 0);
const today = dayNumber(DAY);
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

// A save in which the first `buds` items of every subject are got and the first `blooms` are known.
function save({ buds = 0, blooms = 0 }) {
  const p = freshProgress();
  const subject = (name, order) => {
    const sub = createSubject(order);
    for (const id of order) {
      if (!sub.items[id]) { sub.introduced.push(id); sub.items[id] = newItem(); }
    }
    order.forEach((id, i) => {
      const box = i < blooms ? 4 : i < blooms + buds ? 1 : 0;
      Object.assign(sub.items[id], { box, step: box ? 2 : 0, due: today + 5, daysRight: box ? 2 : 0 });
    });
    p.subjects[name] = sub;
  };
  subject('phonics', JOLLY_ORDER);
  subject('akshar', AKSHAR_ORDER);
  for (const kind of FARM_KINDS) subject(`farm:${kind}`, farmOrder(kind, 100));
  return p;
}
const seed = (page, progress) => page.addInitScript((p) => { localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); }, progress);
const total = (g) => Object.values(g).flat().filter((s) => s > 0).length;
const blooms = (g) => Object.values(g).flat().filter((s) => s === 2).length;

// Only the date is fixed, not the page's timers. Playwright's page.clock runs every timer and animation frame through
// its own loop, which falls behind when software-drawn frames are slow: with frames at about 70 ms, the bloom cheer due
// 1.8 s after she is home came after 4.9 s under page.clock and after 2.1 s with only the date fixed.
test.beforeEach(async ({ page }) => {
  await page.addInitScript((time) => {
    const RealDate = Date;
    globalThis.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [time])); }
      static now() { return time; }
    };
  }, DAY.getTime());
});

test('a new island has nothing grown', async ({ page }) => {
  await openGame(page);
  expect(total((await state(page)).growth)).toBe(0);
  await page.waitForTimeout(2200);
  await shot(page, 'island-0');
});

test('twenty items got shows buds and some blooms, and the island is full when most are grown', async ({ page }) => {
  await seed(page, save({ buds: 6, blooms: 5 }));
  await openGame(page);
  const g = (await state(page)).growth;
  expect(total(g)).toBeGreaterThanOrEqual(20);
  expect(blooms(g)).toBeGreaterThan(0);
  await page.waitForTimeout(2200);
  await shot(page, 'island-20');
});

test('most items grown fills the island and drawing stays cheap', async ({ page }) => {
  await openGame(page);
  await page.waitForTimeout(2200); // a first frame has drawn by now; the count is per frame
  const empty = (await page.evaluate(() => window.__mithu.info())).calls;
  const p = save({ buds: 40, blooms: 60 });
  await page.goto('about:blank');
  await seed(page, p);
  await openGame(page);
  const g = (await state(page)).growth;
  expect(total(g)).toBe(g.garden.length + g.pond.length + g.farm.length);
  expect(blooms(g)).toBeGreaterThan(40);
  await page.waitForTimeout(2200);
  const full = (await page.evaluate(() => window.__mithu.info())).calls;
  expect(full - empty).toBeLessThan(40); // instanced meshes and 24 farm sprites, against 74 places with a stem, head and outline each
  await shot(page, 'island-80');
});

test('no number, count or score is on the island', async ({ page }) => {
  await seed(page, save({ buds: 10, blooms: 10 }));
  await openGame(page);
  await page.waitForTimeout(2000);
  expect((await page.locator('body').innerText()).replace(/\s+/g, ' ')).not.toMatch(/\d/);
});

test('a bloom is pointed out once a session, after she gets back to the island', async ({ page }) => {
  test.setTimeout(240_000);
  const p = save({});
  // Every other letter is one she is getting (step 1, no bud) rather than one she is still meeting (step 0): the picker
  // gives 3 of every 10 prompts to letters at step 0 (adaptive.js), so with any left the first prompt could ask one and grow no bloom.
  for (const id of JOLLY_ORDER) p.subjects.phonics.items[id].step = 1;
  // her first three letters are due today and one right answer from known, so every prompt asks one of them
  for (const id of ['s', 'a', 't']) Object.assign(p.subjects.phonics.items[id], { step: 2, box: 3, due: today - 1, daysRight: 3, lastRightDay: today - 8 });
  await seed(page, p);
  await openGame(page);
  const pointedOut = async () => (await state(page)).pointedOut;
  await enterActivity(page, 'pop');
  await answerRight(page);
  await page.waitForFunction(() => window.__mithu.state().growth.garden.some((s) => s === 2));
  expect(await pointedOut()).toBe(0); // not while she is mid-play
  await page.click('#home');
  await expect.poll(pointedOut, { timeout: 8000 }).toBe(1);
  // a second bloom in the same session is not announced again
  await enterActivity(page, 'pop');
  await answerRight(page);
  expect((await state(page)).growth.garden.filter((x) => x === 2).length).toBe(2);
  await page.click('#home');
  await page.waitForTimeout(3500);
  expect(await pointedOut()).toBe(1);
});
