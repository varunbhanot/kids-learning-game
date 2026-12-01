// Screen geometry shared by the 3D stage and the farm prompts, in CSS pixels from the top-left.
// Choice cards sit in one row centred at 70% of the screen height; the home, back and say buttons
// fill the top edge (to y=98) and the grown-up button the bottom-right corner.
export const TOP_BUTTONS = 105;
export const BOTTOM_MARGIN = 62;
export const MIN_TAP = 72;

export const cardPx = (w, h) => Math.max(96, Math.min(w / 3.5, h * 0.3, 240));

// Centres and size of `n` choice cards in the row.
export function rowRects(n, w, h) {
  const size = cardPx(w, h);
  return Array.from({ length: n }, (_, i) => ({ x: w / 2 + (i - (n - 1) / 2) * size * 1.18, y: h * 0.7, size }));
}

// The band above the choice row where groups of things are drawn.
export function topZone(w, h) {
  const cardsTop = h * 0.7 - cardPx(w, h) / 2;
  return { top: TOP_BUTTONS, bottom: Math.max(TOP_BUTTONS + 60, cardsTop - 8) };
}
