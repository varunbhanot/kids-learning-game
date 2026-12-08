import { test, expect } from './base.js';
import { openGame } from './helpers.js';

// Intent: approved plan kilg-plan-soft-look-and-stickers, Part 1 - the screen is drawn in Mithu's soft style with
// the staged look (bubble, outline on, cut-out stickers); the island stays within 220 draw calls and 140,000
// triangles with 48 stickers; 7 play-spot buttons sit clear of every corner button with Mithu in view.
const STICKERS = ['🦄', '🧚', '🌈', '⭐', '🦋', '🌸', '🏰', '👑', '🌙', '🍄', '🫧', '🪄', '🐇', '🌷', '🍭', '✨'];
const seed48 = (page) => page.addInitScript((st) => {
  localStorage.setItem('mithu.progress.v1', JSON.stringify({ version: 1, subjects: {}, stickers: st, sinceSticker: 0 }));
}, Array.from({ length: 48 }, (_, i) => STICKERS[i % 16]));

test('the island draws the staged look and stays inside the draw budget with 48 stickers', async ({ page }) => {
  await seed48(page);
  await openGame(page);
  await expect(page.locator('html')).toHaveAttribute('data-shape', 'bubble');
  await expect(page.locator('html')).toHaveAttribute('data-ink', 'on');
  await expect(page.locator('html')).toHaveAttribute('data-sticker', 'cutout');
  await expect.poll(() => page.evaluate(() => window.__mithu.stickerSprites())).toBe(48);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => window.__mithu.info());
  expect(info.calls).toBeLessThanOrEqual(220);
  expect(info.triangles).toBeLessThanOrEqual(140_000);
  // Mithu's outline colour on a play-spot disc
  const edge = await page.locator('#spot-garden .icon').evaluate((e) => getComputedStyle(e).borderTopColor);
  expect(edge).toBe('rgb(122, 90, 166)');
  const tap = await page.locator('#spot-garden').boundingBox();
  expect(tap.width).toBeGreaterThanOrEqual(72);
  expect(tap.height).toBeGreaterThanOrEqual(72);
});

for (const [w, h] of [[1180, 820], [820, 1180], [640, 360]]) {
  test(`7 play-spot buttons at ${w} x ${h} stay in at most two rows, clear of every corner button`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await seed48(page);
    await openGame(page);
    const r = await page.evaluate(async () => {
      const el = document.getElementById('spots');
      const names = ['Sound Garden', 'Akshar Pond', 'Counting Farm', 'Story Nest', 'Rainbow Hill', 'Wonder Woods', 'Art and Music'];
      el.innerHTML = names.map((l) => `<button class="pick" aria-label="${l}"><span class="icon">🌸</span><span class="lb">${l}</span></button>`).join('');
      window.__mithu.layoutSpots();
      await new Promise((ok) => setTimeout(ok, 700));
      const picks = [...el.children].map((b) => b.getBoundingClientRect());
      const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      // Home and the 📖 book sit at the top left: 14 px in, 84 px each, 98 px apart
      const corner = { left: 0, top: 0, right: 210, bottom: 112 };
      const g = document.getElementById('grownup').getBoundingClientRect();
      const tops = [...new Set(picks.map((p) => Math.round(p.top)))];
      const top = Math.min(...picks.map((p) => p.top));
      return {
        rows: tops.map((t) => picks.filter((p) => Math.round(p.top) === t).length),
        minWidth: Math.min(...picks.map((p) => p.width)),
        minHeight: Math.min(...picks.map((p) => p.height)),
        hitsGrownup: picks.some((p) => hit(p, g)),
        hitsCorner: picks.some((p) => hit(p, corner)),
        inside: picks.every((p) => p.left >= 0 && p.right <= innerWidth && p.bottom <= innerHeight),
        top, h: innerHeight,
      };
    });
    expect(r.rows.length).toBeLessThanOrEqual(2);
    if (r.rows.length === 2) expect(r.rows).toEqual([4, 3]);
    if (h <= 400) { expect(r.rows).toEqual([7]); expect(r.minWidth).toBe(72); }
    if (w === 1180) expect(r.rows).toEqual([7]);
    expect(r.minWidth).toBeGreaterThanOrEqual(72);
    expect(r.minHeight).toBeGreaterThanOrEqual(72);
    expect(r.hitsGrownup).toBe(false);
    expect(r.hitsCorner).toBe(false);
    expect(r.inside).toBe(true);
    // Mithu stands in the upper half of the view; the buttons leave that half free
    expect(r.top).toBeGreaterThan(r.h * 0.5);
  });
}
