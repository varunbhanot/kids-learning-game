// How the island's play-spot row sits: 3 to 7 buttons in one row when they fit, else two rows (the top
// holds up to 4), and on a screen 400 px tall or less one row of 72 px buttons like the farm menu.
// CLEAR keeps every row off Home and the book (top left) and the grown-up button (bottom right, 56 px).
export const SPOT_CLEAR = 72;
export const SPOT_GAP = 18;
const COMPACT_GAP = 6;
const GROWNUP_ZONE = 64;

export function spotRow(n, w, h) {
  if (h <= 400) {
    // The grown-up corner reaches 56 px in from the edge; a row too wide to pass beside it rides above it.
    const width = n * 72 + (n - 1) * COMPACT_GAP;
    return { rows: 1, top: n, size: 72, gap: COMPACT_GAP, compact: true, raised: width > w - 2 * GROWNUP_ZONE };
  }
  const avail = w - 2 * SPOT_CLEAR;
  const base = n >= 7 ? 120 : 140;
  if (n * base + (n - 1) * SPOT_GAP <= avail) return { rows: 1, top: n, size: base, gap: SPOT_GAP, compact: false, raised: false };
  const top = Math.min(4, Math.ceil(n / 2));
  const size = Math.max(72, Math.min(base, Math.floor((avail - (top - 1) * SPOT_GAP) / top)));
  return { rows: 2, top, size, gap: SPOT_GAP, compact: false, raised: false };
}

export function applySpotRow(el, n, w, h) {
  const r = spotRow(n, w, h);
  el.dataset.rows = String(r.rows);
  el.dataset.compact = String(r.compact);
  el.dataset.raised = String(r.raised);
  el.style.setProperty('--spot-w', `${r.size}px`);
  el.style.setProperty('--spot-gap', `${r.gap}px`);
  el.style.setProperty('--spot-top', String(r.top));
  return r;
}
