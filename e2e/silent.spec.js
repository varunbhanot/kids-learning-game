import { test, expect } from './base.js';
import { openGame, enterActivity, answerRight } from './helpers.js';

// Source: the captain's request that testing make no sound on their machine.
test('speech in a run goes to the silent stand-in and a played clip is muted', async ({ page }) => {
  await openGame(page);
  await enterActivity(page);
  await answerRight(page);
  const spoken = await page.evaluate(() => window.__silence.spoken.length);
  expect(spoken).toBeGreaterThan(0);

  const clip = await page.evaluate(async () => {
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
    await a.play().catch(() => {});
    return { muted: a.muted, volume: a.volume, plays: window.__silence.mediaPlays };
  });
  expect(clip).toEqual({ muted: true, volume: 0, plays: 1 });
});
