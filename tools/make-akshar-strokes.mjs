// One-off generator for src/data/akshar-strokes.js: renders each akshar in the bundled
// Noto Sans Devanagari, thins the ink to a one-pixel skeleton and turns the skeleton into
// finger-tracing strokes. The top line (shirorekha) is cut away first and added as the last stroke.
// Run: node tools/make-akshar-strokes.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { fixBody, HAND_BODY } from './akshar-stroke-fixes.mjs';

const font = fs.readFileSync('node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-500-normal.woff2').toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${font})}</style><canvas id=c></canvas>`);
await page.evaluate(() => document.fonts.load('400px G'));

const result = await page.evaluate(async (letters) => {
  const N = 360;
  const c = document.getElementById('c');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  const out = {};
  for (const letter of letters) {
    g.clearRect(0, 0, N, N);
    g.fillStyle = '#000';
    g.font = `${N * 0.62}px G`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(letter, N / 2, N * 0.7);
    const px = g.getImageData(0, 0, N, N).data;
    let grid = Array.from({ length: N }, (_, y) => Uint8Array.from({ length: N }, (_, x) => (px[(y * N + x) * 4 + 3] > 110 ? 1 : 0)));
    let x0 = N, x1 = 0, y0 = N, y1 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // headline: the topmost run of rows whose ink spans most of the letter's width
    const width = x1 - x0 + 1;
    const rowInk = (y) => grid[y].reduce((a, b) => a + b, 0);
    let top = -1, bottom = -1;
    for (let y = y0; y <= y0 + (y1 - y0) * 0.5; y++) {
      if (rowInk(y) >= width * 0.55) { if (top < 0) top = y; bottom = y; } else if (top >= 0) break;
    }
    let head = null;
    if (top >= 0) {
      let hx0 = N, hx1 = 0;
      for (let y = top; y <= bottom; y++) for (let x = 0; x < N; x++) if (grid[y][x]) { hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); }
      head = { y: (top + bottom) / 2, x0: hx0, x1: hx1 };
      for (let y = top; y <= bottom + 2; y++) grid[y].fill(0);
    }
    // Zhang-Suen thinning
    const get = (y, x) => (y >= 0 && x >= 0 && y < N && x < N ? grid[y][x] : 0);
    let changed = true;
    while (changed) {
      changed = false;
      for (let pass = 0; pass < 2; pass++) {
        const del = [];
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
          if (!grid[y][x]) continue;
          const p = [get(y - 1, x), get(y - 1, x + 1), get(y, x + 1), get(y + 1, x + 1), get(y + 1, x), get(y + 1, x - 1), get(y, x - 1), get(y - 1, x - 1)];
          const b = p.reduce((a, v) => a + v, 0);
          if (b < 2 || b > 6) continue;
          let a = 0;
          for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) a++;
          if (a !== 1) continue;
          if (pass === 0 ? p[0] * p[2] * p[4] === 0 && p[2] * p[4] * p[6] === 0 : p[0] * p[2] * p[6] === 0 && p[0] * p[4] * p[6] === 0) del.push([y, x]);
        }
        if (del.length) changed = true;
        for (const [y, x] of del) grid[y][x] = 0;
      }
    }
    const nb = (y, x) => {
      const r = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dy || dx) && get(y + dy, x + dx)) r.push([y + dy, x + dx]);
      return r;
    };
    const key = (y, x) => y * N + x;
    const deg = new Map();
    const pts = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x]) { pts.push([y, x]); deg.set(key(y, x), nb(y, x).length); }
    const isNode = (y, x) => deg.get(key(y, x)) !== 2;
    const seen = new Set();
    const segs = [];
    const walk = (start, first) => {
      const path = [start, first];
      seen.add(key(...first));
      let cur = first;
      while (!isNode(...cur)) {
        const next = nb(...cur).find((q) => !seen.has(key(...q)) && key(...q) !== key(...start));
        if (!next) break;
        seen.add(key(...next));
        path.push(next);
        cur = next;
      }
      return path;
    };
    for (const p of pts) if (isNode(...p)) {
      for (const q of nb(...p)) if (!seen.has(key(...q)) && !(isNode(...q))) segs.push(walk(p, q));
    }
    for (const p of pts) if (!seen.has(key(...p)) && !isNode(...p)) { // closed loops
      seen.add(key(...p));
      const first = nb(...p).find((q) => !seen.has(key(...q)));
      if (first) segs.push(walk(p, first));
    }
    const rdp = (pl, eps) => {
      if (pl.length < 3) return pl;
      const [ay, ax] = pl[0], [by, bx] = pl[pl.length - 1];
      let md = 0, mi = 0;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      for (let i = 1; i < pl.length - 1; i++) {
        const d = Math.abs((bx - ax) * (ay - pl[i][0]) - (ax - pl[i][1]) * (by - ay)) / len;
        if (d > md) { md = d; mi = i; }
      }
      if (md <= eps) return [pl[0], pl[pl.length - 1]];
      return [...rdp(pl.slice(0, mi + 1), eps).slice(0, -1), ...rdp(pl.slice(mi), eps)];
    };
    const plen = (pl) => pl.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]) : 0), 0);
    const spur = N * 0.05;
    let strokes = segs
      .filter((s) => !(plen(s) < spur && (deg.get(key(...s[0])) === 1 || deg.get(key(...s[s.length - 1])) === 1)))
      .filter((s) => plen(s) > N * 0.025)
      .map((s) => rdp(s, N * 0.012).map(([y, x]) => [x, y]));
    // orient each stroke from its top (or left) end
    strokes = strokes.map((s) => {
      const a = s[0], b = s[s.length - 1];
      const flip = Math.abs(a[1] - b[1]) > N * 0.04 ? a[1] > b[1] : a[0] > b[0];
      return flip ? s.slice().reverse() : s;
    });
    strokes.sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1]);
    // glyph box -> game box 0.08..0.92, uniform scale, centred
    const gx0 = Math.min(x0, ...strokes.flat().map((p) => p[0])), gx1 = Math.max(x1, ...strokes.flat().map((p) => p[0]));
    const gy0 = y0, gy1 = Math.max(y1, ...strokes.flat().map((p) => p[1]));
    const scale = 0.82 / Math.max(gx1 - gx0, gy1 - gy0);
    const cx = (gx0 + gx1) / 2, cy = (gy0 + gy1) / 2;
    const map = ([x, y]) => [Math.round((0.5 + (x - cx) * scale) * 100) / 100, Math.round((0.5 + (y - cy) * scale) * 100) / 100];
    const mapped = strokes.map((s) => s.map(map));
    if (head) mapped.push([map([head.x0, head.y]), map([head.x1, head.y])]);
    out[letter] = { strokes: mapped, hasHead: !!head, fit: { cx, cy, scale } };
  }
  return out;
}, AKSHAR_ORDER);
await browser.close();

// The skeleton comes out in pieces at every junction. Join pieces whose ends nearly touch and
// continue smoothly, so a child follows a few long strokes instead of many fragments.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = (u, v) => Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1))));
const dir = (a, b) => [b[0] - a[0], b[1] - a[1]];
function joinPieces(strokes, reach = 0.07) {
  const list = strokes.map((s) => s.slice());
  for (;;) {
    let best = null;
    for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const a = list[i], b = list[j];
      const gap = dist(a[a.length - 1], b[0]);
      if (gap > reach) continue;
      const turn = angle(dir(a[Math.max(0, a.length - 2)], a[a.length - 1]), dir(b[0], b[Math.min(1, b.length - 1)]));
      if (turn > 1.9) continue;
      const cost = gap + 0.05 * turn;
      if (!best || cost < best.cost) best = { cost, i, j };
    }
    if (!best) {
      // a piece may need flipping to meet another: try reversing and retry once per stroke
      const flipped = list.findIndex((a, i) => list.some((b, j) => j !== i && (dist(a[0], b[0]) < reach || dist(a[0], b[b.length - 1]) < reach) && !(dist(a[a.length - 1], b[0]) < reach)));
      if (flipped < 0 || joinPieces.guard++ > 400) return list;
      list[flipped].reverse();
      continue;
    }
    const merged = [...list[best.i], ...list[best.j]];
    list.splice(Math.max(best.i, best.j), 1);
    list.splice(Math.min(best.i, best.j), 1, merged);
  }
}
joinPieces.guard = 0;
const len = (s) => s.reduce((a, p, i) => a + (i ? dist(p, s[i - 1]) : 0), 0);
for (const l of AKSHAR_ORDER) {
  const body = result[l].strokes.slice(0, result[l].hasHead ? -1 : undefined);
  const head = result[l].hasHead ? result[l].strokes.at(-1) : null;
  joinPieces.guard = 0;
  // skeleton crumbs lying along the top line would get a number of their own
  const strays = (s) => head && s.every(([, y]) => Math.abs(y - head[0][1]) <= 0.07);
  let merged = joinPieces(body).filter((s) => len(s) > 0.06 && !strays(s));
  merged = merged.map((s) => {
    const a = s[0], b = s[s.length - 1];
    const flip = Math.abs(a[1] - b[1]) > 0.06 ? a[1] > b[1] : a[0] > b[0];
    return flip ? s.slice().reverse() : s;
  }).sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1]);
  result[l].strokes = head ? [...merged, head] : merged;
}
// corrections need the generated अ as their pattern, so apply them once every letter is done
const pattern = { strokes: result['अ'].strokes.slice(0, -1) };
for (const l of AKSHAR_ORDER) {
  if (!['अ', 'आ', 'ओ', 'औ', 'अं', 'अः', 'ङ', 'ई'].includes(l) && !(l in HAND_BODY)) continue;
  const all = result[l].strokes;
  result[l].strokes = [...fixBody(l, all.slice(0, -1), pattern), all.at(-1)];
}
const lines = AKSHAR_ORDER.map((l) => `  '${l}': ${JSON.stringify(result[l].strokes)},${result[l].hasHead ? '' : ' // no top line found'}`);
fs.writeFileSync('src/data/akshar-strokes.js', `// Generated by tools/make-akshar-strokes.mjs from the bundled Devanagari font, in a 0..1 box (y down).
// Each akshar's last stroke is its top line (shirorekha), drawn after the body.
export const AKSHAR_STROKES = {\n${lines.join('\n')}\n};\n`);
fs.writeFileSync(process.env.FIT ?? '/dev/null', JSON.stringify(Object.fromEntries(AKSHAR_ORDER.map((l) => [l, result[l].fit]))));
console.log('missing top line:', AKSHAR_ORDER.filter((l) => !result[l].hasHead).join(' ') || 'none');
console.log('strokes per letter:', AKSHAR_ORDER.map((l) => result[l].strokes.length).join(' '));
