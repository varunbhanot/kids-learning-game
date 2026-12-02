import { test, expect } from './base.js';
import fs from 'node:fs';
import { openGame, enterActivity, answerRight } from './helpers.js';

// Source: the captain's request that testing make no sound on their machine.
test('speech in a run goes to the silent stand-in and a played clip is muted', async ({ page }) => {
  // No shipped clips, so the garden prompt is spoken by the device voice and reaches the stand-in.
  await page.route('**/voice/manifest.json', (r) => r.fulfill({ json: { clips: {} } }));
  await openGame(page);
  await enterActivity(page);
  await answerRight(page);
  const spoken = await page.evaluate(() => window.__silence.spoken.length);
  expect(spoken).toBeGreaterThan(0);

  const clip = await page.evaluate(async () => {
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
    await a.play().catch(() => {});
    return { muted: a.muted, volume: a.volume };
  });
  expect(clip).toEqual({ muted: true, volume: 0 });
});

// A spec importing test from @playwright/test would speak aloud again, so every spec must use the silent base.
test('every end-to-end spec takes its test from the silent base', () => {
  const dir = new URL('.', import.meta.url);
  const specs = fs.readdirSync(dir).filter((f) => f.endsWith('.spec.js'));
  expect(specs.length).toBeGreaterThan(1);
  for (const f of specs) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    expect(src, f).toMatch(/import \{[^}]*\btest\b[^}]*\} from '\.\/base\.js'/);
    expect(src, f).not.toMatch(/from '@playwright\/test'/);
  }
});
