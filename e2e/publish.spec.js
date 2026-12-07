// Intent (KILG-30, captain: "why are akshar ponds and counting farm sleeping?"): a device that installed the game
// shows a newly published version on its first open, not the earlier saved copy.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { test, expect } from './base.js';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

test('first open after a publish shows the new index; offline falls back to the saved copy', async ({ page, context }) => {
  // Serves the built dist/, with a marker in index.html that the "publish" later changes.
  let marker = 'publish-one';
  const dist = join(process.cwd(), 'dist');
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    let file = join(dist, path === '/' ? 'index.html' : path);
    if (!existsSync(file)) { res.writeHead(404).end(); return; }
    let body = readFileSync(file);
    if (file.endsWith('index.html')) body = Buffer.from(body.toString().replace('</body>', `<!--${marker}--></body>`));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${server.address().port}/`;
  const seen = () => page.evaluate(() => document.documentElement.outerHTML.match(/publish-\w+/)?.[0] ?? 'none');
  try {
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    expect(await seen()).toBe('publish-one');

    marker = 'publish-two';
    await page.goto(url);
    expect(await seen()).toBe('publish-two');

    await context.setOffline(true);
    await page.goto(url);
    // sw.js is unchanged in this simulated publish, so the saved copy is still the first one.
    expect(await seen()).toBe('publish-one');
  } finally {
    await new Promise((r) => server.close(r));
  }
});
