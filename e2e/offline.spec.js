// Intent (approved plan, piece D): the game "installs to the tablet's home screen and plays offline".
import { test, expect } from '@playwright/test';
import { state } from './helpers.js';

test('installable manifest, then the island loads with the network off', async ({ page, context }) => {
  await page.goto('/?hooks=1');
  await expect.poll(async () => (await state(page)).screen).toBe('island');

  const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  expect(manifest.start_url).toBe('./');
  expect(manifest.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));

  // The worker finishes precaching on install; wait for it to control this page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.goto('/?hooks=1');
  await page.waitForFunction(() => window.__mithu);
  await expect.poll(async () => (await state(page)).screen).toBe('island');
  await page.click('#spot-garden');
  await expect(page.locator('#act-pop')).toBeVisible();
});
