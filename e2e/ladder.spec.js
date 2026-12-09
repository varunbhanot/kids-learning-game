import { test, expect } from './base.js';
import { state, openGame, waitPrompt, tapCard } from './helpers.js';
import { freshProgress, subjectOf } from '../src/engine/progress.js';
import { pickNext, recordPrompt, dayNumber } from '../src/engine/adaptive.js';
import { JOLLY_ORDER, BLEND_WORDS } from '../src/data/phonics.js';
import { AKSHAR_ORDER, JOIN_WORDS } from '../src/data/akshar.js';
import { farmOrder } from '../src/engine/numeracy.js';
import { RUNGS, rungOrder, rungOpen } from '../src/engine/ladder.js';
import { STRINGS } from '../src/data/strings.js';

// Source: KILG-40 Part 3 (skill-ladder). From a save where the rung before is known, one new rung wakes: Mithu
// says so once on the island, its door opens in the menu, and a prompt from it is played and remembered.

const shot = async (page, name) => {
  if (process.env.EVIDENCE) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.EVIDENCE}/${name}.png` }); }
};

// Plays a subject through the real engine on two days, right first time, so the save is what real play leaves behind.
function learn(progress, name, order, days = [dayNumber() - 3, dayNumber() - 2]) {
  const sub = subjectOf(progress, name, order);
  let s = 5;
  const rng = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (const day of days) {
    const seen = new Set();
    for (let i = 0; i < 6000 && !order.every((id) => seen.has(id) && sub.items[id]); i++) {
      const { id } = pickNext(sub, rng, day);
      recordPrompt(sub, id, 0, order, { day });
      seen.add(id);
    }
  }
}
const seed = (page, build) => {
  const progress = freshProgress();
  build(progress);
  return page.addInitScript((p) => { if (!localStorage.getItem('mithu.progress.v2')) localStorage.setItem('mithu.progress.v2', JSON.stringify(p)); }, progress);
};
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mithu.progress.v2')));
const spoken = (page) => page.evaluate(() => window.__mithu.spoken());

const hindiVoice = (page) => page.addInitScript(() => {
  speechSynthesis.getVoices = () => [{ name: 'Local Hindi', lang: 'hi-IN', localService: true }, { name: 'Local English', lang: 'en-IN', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 250);
});

test('Sound Garden: the blend train known wakes Read a word once; the next rung stays hidden; a prompt shows the word and names it after the tap', async ({ page }) => {
  await seed(page, (p) => { learn(p, 'phonics', JOLLY_ORDER); learn(p, 'blend', BLEND_WORDS.map((w) => w.word)); });
  await openGame(page);
  expect(await page.evaluate(() => window.__mithu.openRungs())).toEqual(['read']);
  expect((await state(page)).woke).toEqual({});
  await page.mouse.click(600, 120); // the first touch greets her, then Mithu says what woke
  await expect.poll(async () => (await spoken(page)).includes(STRINGS.en.woke.garden)).toBe(true);
  expect((await state(page)).woke).toEqual({ read: true });
  expect((await spoken(page)).filter((x) => x.includes('woke up'))).toEqual([STRINGS.en.woke.garden]);

  await page.click('#spot-garden');
  await expect(page.locator('#rung-read')).not.toHaveClass(/asleep/);
  await expect(page.locator('#rung-digraph')).toHaveCount(0);
  await shot(page, 'garden-menu-read-open');
  await page.click('#rung-read');
  await waitPrompt(page);
  const s = await state(page);
  expect(BLEND_WORDS.map((w) => w.word)).toContain(s.target);
  await expect(page.locator('#wordbar')).toHaveText(s.target);
  expect((await spoken(page)).join(' ')).not.toContain(`${s.target}.`);
  await shot(page, 'garden-read-a-word');
  await tapCard(page, s.target);
  await expect.poll(async () => (await spoken(page)).includes(s.target)).toBe(true);
  await expect.poll(async () => (await saved(page)).subjects['rung:read']?.items[s.target]?.seen).toBe(1);
});

test('Mithu announces a woken rung once: a reload does not say it again', async ({ page }) => {
  await seed(page, (p) => { learn(p, 'phonics', JOLLY_ORDER); learn(p, 'blend', BLEND_WORDS.map((w) => w.word)); });
  await openGame(page);
  await page.mouse.click(600, 120);
  await expect.poll(async () => (await saved(page)).woke).toEqual({ read: true });
  await page.reload();
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.mouse.click(600, 120);
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
  expect((await spoken(page)).some((x) => x.includes('woke up'))).toBe(false);
});

test('Counting Farm: numerals known wake Before and after; the question shows a ? and a right tap is saved under it', async ({ page }) => {
  await seed(page, (p) => learn(p, 'farm:numeral', farmOrder('numeral', 100)));
  await openGame(page);
  expect(await page.evaluate(() => window.__mithu.openRungs())).toEqual(['neighbours']);
  await page.click('#spot-farm');
  await expect(page.locator('#rung-neighbours')).not.toHaveClass(/asleep/);
  await expect(page.locator('#rung-same')).toHaveCount(0);
  await shot(page, 'farm-menu-neighbours-open');
  await page.click('#rung-neighbours');
  await waitPrompt(page);
  await expect(page.locator('#wordbar')).toContainText('?');
  await shot(page, 'farm-before-after');
  const s = await state(page);
  await tapCard(page, s.target);
  await expect.poll(async () => Object.values((await saved(page)).subjects['farm:neighbours'].items).reduce((a, i) => a + i.seen, 0)).toBe(1);
});

test('Akshar Pond: the two-letter words known wake More two-letter words, played in Hindi with the word shown', async ({ page }) => {
  await hindiVoice(page);
  await seed(page, (p) => { learn(p, 'akshar', AKSHAR_ORDER); learn(p, 'join', JOIN_WORDS.map((w) => w.word)); });
  await openGame(page);
  expect(await page.evaluate(() => window.__mithu.openRungs())).toContain('words2');
  await page.click('#spot-pond');
  await expect(page.locator('#rung-words2')).not.toHaveClass(/asleep/);
  await shot(page, 'pond-menu-words2-open');
  await page.click('#rung-words2');
  await waitPrompt(page);
  const s = await state(page);
  await expect(page.locator('#wordbar')).toHaveText(s.target);
  await shot(page, 'pond-more-words');
  await tapCard(page, s.target);
  await expect.poll(async () => (await saved(page)).subjects['rung:words2']?.items[s.target]?.seen).toBe(1);
});

// Every rung of every spot, entered from a save in which all the rungs before it are known: it opens, shows a
// question that fits the screen, accepts the right tap and remembers it under its own subject.
test('all 17 rungs open from a fully known save, show a prompt, and save a right tap', async ({ page }) => {
  test.setTimeout(300_000);
  await hindiVoice(page);
  let order;
  await seed(page, (p) => {
    learn(p, 'phonics', JOLLY_ORDER);
    learn(p, 'blend', BLEND_WORDS.map((w) => w.word));
    learn(p, 'akshar', AKSHAR_ORDER);
    learn(p, 'join', JOIN_WORDS.map((w) => w.word));
    learn(p, 'matra', ['राजा', 'गाना', 'पापा', 'माला', 'ताला', 'नाव']);
    for (const k of ['numeral', 'compare', 'shape', 'add']) learn(p, `farm:${k}`, farmOrder(k, 100));
    for (const r of RUNGS) {
      const ctx = { progress: p, cap: 100 };
      expect(rungOpen(r, ctx), r.kind).toBe(true);
      learn(p, r.subject, rungOrder(r, ctx));
    }
    order = RUNGS.map((r) => r.kind);
  });
  await openGame(page);
  expect(await page.evaluate(() => window.__mithu.openRungs())).toEqual(order);
  for (const r of RUNGS) {
    await page.click(`#spot-${r.spot}`);
    await expect(page.locator(`#rung-${r.kind}`), r.kind).not.toHaveClass(/asleep/);
    await page.click(`#rung-${r.kind}`);
    await waitPrompt(page);
    const s = await state(page);
    await shot(page, `rung-${r.kind}`);
    const before = await saved(page);
    const total = (name) => Object.values(before.subjects[name]?.items ?? {}).reduce((a, i) => a + i.seen, 0);
    await tapCard(page, s.target);
    await expect.poll(async () => Object.values((await saved(page)).subjects[r.subject].items).reduce((a, i) => a + i.seen, 0), r.kind).toBe(total(r.subject) + 1);
    await page.click('#home');
    await expect.poll(async () => (await state(page)).screen).toBe('island');
  }
});
