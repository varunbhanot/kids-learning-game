import { STROKES } from '../data/phonics.js';
import { AKSHAR_STROKES } from '../data/akshar-strokes.js';

const TOLERANCE = 0.17; // fraction of the box; generous for small fingers
// Devanagari strokes sit closer together (body strokes sit under the top line), so a wide
// tolerance would let a scribble near one stroke count for its neighbours.
const TOLERANCE_AKSHAR = 0.11;
const strokesOf = (letter) => STROKES[letter] ?? AKSHAR_STROKES[letter];
const NEEDED = 0.85;

function resample(stroke, step = 0.04) {
  const out = [stroke[0]];
  for (let i = 1; i < stroke.length; i++) {
    const [x0, y0] = stroke[i - 1];
    const [x1, y1] = stroke[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export function guidePoints(letter) {
  return strokesOf(letter).flatMap((s) => resample(s));
}

// Share of the guide the finger path came near (0..1).
export function coverage(letter, fingerPoints) {
  const guide = guidePoints(letter);
  if (!guide.length || !fingerPoints.length) return 0;
  const tolerance = STROKES[letter] ? TOLERANCE : TOLERANCE_AKSHAR;
  const hit = guide.filter(([gx, gy]) => fingerPoints.some(([fx, fy]) => Math.hypot(fx - gx, fy - gy) <= tolerance));
  return hit.length / guide.length;
}
// The first animation frame can be stamped before `born` is read, so elapsed time may be negative; an index below 0 would throw in the painter and stop it for good.
export const arrowIndex = (elapsedMs, count) => Math.min(count - 1, Math.floor(((Math.max(0, elapsedMs) / 1200) % 1) * count));
export const isTraced = (letter, finger) => coverage(letter, finger) >= NEEDED;

// Draws the guide and collects the finger path on a canvas inside `host`.
export function mountTrace(host, letter, onDone) {
  host.innerHTML = '';
  const size = Math.round(Math.min(innerWidth * 0.86, innerHeight * 0.62, 420));
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * dpr;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.dataset.testid = 'trace-canvas';
  host.append(canvas);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const pad = size * 0.1;
  const span = size - pad * 2;
  const px = ([x, y]) => [pad + x * span, pad + y * span];
  const finger = [];
  let drawing = false;
  let finished = false;
  let raf = 0;
  const born = performance.now();

  function paint(now) {
    g.clearRect(0, 0, size, size);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#e6d5f7';
    g.lineWidth = size * 0.1;
    for (const s of strokesOf(letter)) {
      g.beginPath();
      s.forEach((p, i) => { const [x, y] = px(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    }
    // numbered start dots and a travelling arrow show the stroke direction
    g.font = `700 ${size * 0.07}px Andika, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    strokesOf(letter).forEach((s, i) => {
      const [x, y] = px(s[0]);
      g.fillStyle = '#ff8fb1';
      g.beginPath(); g.arc(x, y, size * 0.05, 0, 7); g.fill();
      g.fillStyle = '#fff';
      g.fillText(String(i + 1), x, y + 1);
      const pts = resample(s);
      const [ax, ay] = px(pts[arrowIndex(now - born, pts.length)]);
      g.fillStyle = '#7b5cd6';
      g.beginPath(); g.arc(ax, ay, size * 0.025, 0, 7); g.fill();
    });
    g.strokeStyle = '#ffa8d0';
    g.lineWidth = size * 0.06;
    g.beginPath();
    finger.forEach(([fx, fy], i) => { const [x, y] = [pad + fx * span, pad + fy * span]; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    if (finger.length > 1) g.stroke();
    raf = requestAnimationFrame(paint);
  }
  raf = requestAnimationFrame(paint);

  const toUnit = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width * size - pad) / span, ((e.clientY - r.top) / r.height * size - pad) / span];
  };
  canvas.addEventListener('pointerdown', (e) => { drawing = true; canvas.setPointerCapture(e.pointerId); finger.push(toUnit(e)); });
  canvas.addEventListener('pointermove', (e) => { if (drawing) finger.push(toUnit(e)); });
  const end = () => {
    drawing = false;
    if (!finished && isTraced(letter, finger)) { finished = true; onDone(); }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  return { stop: () => cancelAnimationFrame(raf), canvas, size, pad, span };
}
