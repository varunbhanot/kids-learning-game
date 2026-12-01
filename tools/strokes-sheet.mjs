// Draws every akshar's tracing guide over its font glyph so the guides can be inspected by eye.
// Run: node tools/strokes-sheet.mjs out.png
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { AKSHAR_ORDER } from '../src/data/akshar.js';
import { AKSHAR_STROKES } from '../src/data/akshar-strokes.js';
const FIT = JSON.parse(fs.readFileSync(process.env.FIT));

const font = fs.readFileSync('node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-500-normal.woff2').toString('base64');
const LETTERS = process.env.LETTERS ? process.env.LETTERS.split(',') : AKSHAR_ORDER;
const S = Number(process.env.CELL ?? 150);
const COLS = Number(process.env.COLS ?? 10);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: COLS * S, height: Math.ceil(LETTERS.length / COLS) * S } });
await page.setContent(`<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#fff}</style><canvas id=c width=${COLS * S} height=${Math.ceil(LETTERS.length / COLS) * S}></canvas>`);
await page.evaluate(() => document.fonts.load('40px G'));
await page.evaluate(({ letters, strokes, fit, S, COLS }) => {
  const g = document.getElementById('c').getContext('2d');
  letters.forEach((l, i) => {
    const ox = (i % COLS) * S, oy = Math.floor(i / COLS) * S;
    g.strokeStyle = '#ddd'; g.strokeRect(ox, oy, S, S);
    if (S > 300) for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(ox + k * S / 10, oy); g.lineTo(ox + k * S / 10, oy + S); g.moveTo(ox, oy + k * S / 10); g.lineTo(ox + S, oy + k * S / 10); g.strokeStyle = k === 5 ? '#aaa' : '#eee'; g.stroke(); }
    const f = fit[l]; const sc = f.scale * S;
    g.save(); g.translate(ox + S / 2, oy + S / 2); g.scale(sc, sc); g.translate(-f.cx, -f.cy);
    g.fillStyle = '#ccc'; g.font = `${360 * 0.62}px G`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(l, 180, 360 * 0.7); g.restore();
    const palette = ['#d33', '#27c', '#2a2', '#c70', '#a3c', '#099', '#c07', '#555'];
    strokes[l].forEach((s, k) => {
      g.strokeStyle = palette[k % palette.length]; g.lineWidth = 2; g.beginPath();
      s.forEach(([x, y], j) => (j ? g.lineTo(ox + x * S, oy + y * S) : g.moveTo(ox + x * S, oy + y * S))); g.stroke();
      g.fillStyle = palette[k % palette.length]; g.beginPath(); g.arc(ox + s[0][0] * S, oy + s[0][1] * S, 3, 0, 7); g.fill();
    });
  });
}, { letters: LETTERS, strokes: AKSHAR_STROKES, fit: FIT, S, COLS });
await page.screenshot({ path: process.argv[2], clip: { x: 0, y: 0, width: COLS * S, height: Math.ceil(LETTERS.length / COLS) * S } });
await browser.close();
