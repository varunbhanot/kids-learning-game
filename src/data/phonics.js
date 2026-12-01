// Sound Garden content. Letter order follows Jolly Phonics groups 1-4
// (single letters only; digraphs are beyond UKG and left out of this piece).
export const JOLLY_ORDER = [
  's', 'a', 't', 'i', 'p', 'n',
  'c', 'k', 'e', 'h', 'r', 'm', 'd',
  'g', 'o', 'u', 'l', 'f', 'b',
  'j', 'z', 'w', 'v', 'y', 'x', 'q',
];
export const ABC_ORDER = 'abcdefghijklmnopqrstuvwxyz'.split('');

// One picture word per letter; the word starts with the letter's sound.
// x has none: no common picture word begins with its sound.
export const FIRST_SOUND_WORDS = {
  a: { word: 'apple', icon: '🍎' }, b: { word: 'ball', icon: '⚽' },
  c: { word: 'cat', icon: '🐱' }, d: { word: 'dog', icon: '🐶' },
  e: { word: 'egg', icon: '🥚' }, f: { word: 'fish', icon: '🐟' },
  g: { word: 'goat', icon: '🐐' }, h: { word: 'hat', icon: '🎩' },
  i: { word: 'ink', icon: '🖋️' }, j: { word: 'juice', icon: '🧃' },
  k: { word: 'kite', icon: '🪁' }, l: { word: 'lion', icon: '🦁' },
  m: { word: 'moon', icon: '🌙' }, n: { word: 'nose', icon: '👃' },
  o: { word: 'orange', icon: '🍊' }, p: { word: 'pig', icon: '🐷' },
  q: { word: 'queen', icon: '👸' }, r: { word: 'rabbit', icon: '🐰' },
  s: { word: 'sun', icon: '☀️' }, t: { word: 'tiger', icon: '🐯' },
  u: { word: 'umbrella', icon: '☂️' }, v: { word: 'van', icon: '🚐' },
  w: { word: 'watch', icon: '⌚' }, y: { word: 'yarn', icon: '🧶' },
  z: { word: 'zebra', icon: '🦓' },
};

// Three-letter words for the blend train; every letter is a single-letter sound above.
export const BLEND_WORDS = [
  { word: 'sun', icon: '☀️' }, { word: 'pin', icon: '📌' },
  { word: 'pan', icon: '🍳' }, { word: 'ant', icon: '🐜' },
  { word: 'cat', icon: '🐱' }, { word: 'hat', icon: '🎩' },
  { word: 'hen', icon: '🐔' }, { word: 'pen', icon: '🖊️' },
  { word: 'pig', icon: '🐷' }, { word: 'dog', icon: '🐶' },
  { word: 'bed', icon: '🛏️' }, { word: 'bus', icon: '🚌' },
  { word: 'cup', icon: '🥤' }, { word: 'net', icon: '🥅' },
  { word: 'nut', icon: '🥜' }, { word: 'fox', icon: '🦊' },
  { word: 'bat', icon: '🦇' }, { word: 'rat', icon: '🐀' },
  { word: 'mud', icon: '🟤' }, { word: 'jam', icon: '🍓' },
];

// Stroke guides for tracing, lowercase, in a 0..1 box (y down). Hand-made
// polylines; tracing accepts a finger path that comes near them.
export const arc = (cx, cy, rx, ry, a0, a1, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
export const circle = (cx, cy, r) => arc(cx, cy, r, r, -40, 320, 20);
export const STROKES = {
  a: [circle(0.45, 0.62, 0.24), [[0.69, 0.4], [0.69, 0.88]]],
  b: [[[0.28, 0.1], [0.28, 0.88]], arc(0.5, 0.64, 0.24, 0.24, 180, 540, 20)],
  c: [arc(0.55, 0.62, 0.26, 0.26, -40, -320, 16).map((p) => p)],
  d: [circle(0.45, 0.62, 0.24), [[0.69, 0.1], [0.69, 0.88]]],
  e: [[[0.24, 0.62], [0.76, 0.62], ...arc(0.5, 0.62, 0.26, 0.26, -10, -320, 16)]],
  f: [[...arc(0.62, 0.28, 0.16, 0.18, 20, 180, 6), [0.46, 0.88]], [[0.28, 0.46], [0.7, 0.46]]],
  g: [circle(0.45, 0.58, 0.22), [[0.67, 0.4], [0.67, 0.8], ...arc(0.45, 0.8, 0.22, 0.12, 0, 120, 5)]],
  h: [[[0.28, 0.1], [0.28, 0.88]], [[0.28, 0.6], ...arc(0.5, 0.6, 0.22, 0.14, 180, 360, 8), [0.72, 0.88]]],
  i: [[[0.5, 0.4], [0.5, 0.88]], [[0.5, 0.2], [0.5, 0.24]]],
  j: [[[0.55, 0.4], [0.55, 0.8], ...arc(0.4, 0.8, 0.15, 0.1, 0, 140, 5)], [[0.55, 0.2], [0.55, 0.24]]],
  k: [[[0.3, 0.1], [0.3, 0.88]], [[0.7, 0.4], [0.3, 0.68]], [[0.45, 0.58], [0.72, 0.88]]],
  l: [[[0.5, 0.1], [0.5, 0.88]]],
  m: [[[0.2, 0.4], [0.2, 0.88]], [[0.2, 0.55], ...arc(0.36, 0.55, 0.16, 0.14, 180, 360, 6), [0.52, 0.88]], [[0.52, 0.55], ...arc(0.68, 0.55, 0.16, 0.14, 180, 360, 6), [0.84, 0.88]]],
  n: [[[0.3, 0.4], [0.3, 0.88]], [[0.3, 0.58], ...arc(0.5, 0.58, 0.2, 0.16, 180, 360, 8), [0.7, 0.88]]],
  o: [circle(0.5, 0.62, 0.26)],
  p: [[[0.3, 0.4], [0.3, 1]], arc(0.52, 0.62, 0.22, 0.22, 180, 540, 20)],
  q: [circle(0.45, 0.62, 0.24), [[0.69, 0.4], [0.69, 1]]],
  r: [[[0.34, 0.4], [0.34, 0.88]], [[0.34, 0.6], ...arc(0.55, 0.55, 0.2, 0.12, 180, 270, 4)]],
  s: [[...arc(0.5, 0.52, 0.2, 0.12, -30, -270, 10), ...arc(0.5, 0.76, 0.2, 0.12, -90, 150, 10)]],
  t: [[[0.45, 0.12], [0.45, 0.88]], [[0.25, 0.4], [0.68, 0.4]]],
  u: [[[0.28, 0.4], [0.28, 0.7], ...arc(0.5, 0.7, 0.22, 0.18, 180, 0, 8), [0.72, 0.4]], [[0.72, 0.4], [0.72, 0.88]]],
  v: [[[0.25, 0.4], [0.5, 0.88], [0.75, 0.4]]],
  w: [[[0.15, 0.4], [0.32, 0.88], [0.5, 0.5], [0.68, 0.88], [0.85, 0.4]]],
  x: [[[0.25, 0.4], [0.75, 0.88]], [[0.75, 0.4], [0.25, 0.88]]],
  y: [[[0.25, 0.4], [0.5, 0.82]], [[0.75, 0.4], [0.5, 0.82], [0.4, 1]]],
  z: [[[0.25, 0.4], [0.75, 0.4], [0.25, 0.88], [0.75, 0.88]]],
};
