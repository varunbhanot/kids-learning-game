import * as THREE from 'three';

export const LATIN = '"Andika", "Comic Sans MS", sans-serif';
export const DEVANAGARI = '"Noto Sans Devanagari", sans-serif';

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

// A shape drawn at a turn; a rectangle is longer than a square so the two cannot be mistaken.
function drawShape(g, kind, mid, size, turn) {
  const r = size * 0.4;
  g.save();
  g.translate(mid, mid);
  g.rotate((turn * Math.PI) / 180);
  g.fillStyle = { circle: '#ff8fb1', square: '#8fd3ff', triangle: '#ffd966', rectangle: '#9be8a0' }[kind];
  g.strokeStyle = '#5b3a8c';
  g.lineWidth = size * 0.035;
  g.lineJoin = 'round';
  g.beginPath();
  if (kind === 'circle') g.arc(0, 0, r, 0, Math.PI * 2);
  else if (kind === 'square') g.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
  else if (kind === 'rectangle') g.rect(-r * 1.15, -r * 0.6, r * 2.3, r * 1.2);
  else { g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.75); g.lineTo(-r * 0.95, r * 0.75); g.closePath(); }
  g.fill();
  g.stroke();
  g.restore();
}

// A ribbon (lying down) or a tower (standing) whose size is `len`, a fraction of the card, so the biggest is clear.
function drawBar(g, { len, vertical }, size) {
  const long = size * 0.62 * len;
  const thick = size * 0.15;
  const w = vertical ? thick : long;
  const h = vertical ? long : thick;
  const x = size / 2 - w / 2;
  const y = vertical ? size * 0.78 - h : size / 2 - h / 2;
  g.fillStyle = vertical ? '#c9b3ff' : '#ff8fb1';
  g.strokeStyle = '#5b3a8c';
  g.lineWidth = size * 0.02;
  g.beginPath();
  g.roundRect(x, y, w, h, thick / 2);
  g.fill();
  g.stroke();
}

// A colour as a round swatch with a dark rim, so white and black read against the card too.
function drawSwatch(g, hex, size) {
  g.fillStyle = hex;
  g.strokeStyle = '#5b3a8c';
  g.lineWidth = size * 0.035;
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}

// Where a thing is: a table (open underneath) or a box (solid), the thing on it, under it or half behind it.
// Everything is drawn on a ground line so "under" and "behind" are plain to see.
function drawScene(g, { icon, holder, rel }, size) {
  const u = size;
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.roundRect(u * 0.04, u * 0.04, u * 0.92, u * 0.92, u * 0.1);
  g.fill();
  g.strokeStyle = '#c9b3ff';
  g.lineWidth = u * 0.025;
  g.stroke();
  g.strokeStyle = '#5b3a8c';
  g.lineWidth = u * 0.02;
  g.lineJoin = 'round';
  const ground = u * 0.84;
  g.beginPath();
  g.moveTo(u * 0.1, ground);
  g.lineTo(u * 0.9, ground);
  g.stroke();
  const thing = (x, y, big) => { g.font = `${u * big}px ${EMOJI_FONT}`; g.fillText(icon, x, y); };
  if (holder === 'table') {
    const top = u * 0.5;
    if (rel === 'under') thing(u * 0.5, ground - u * 0.13, 0.26);
    g.fillStyle = '#d9a679';
    g.beginPath();
    g.roundRect(u * 0.18, top, u * 0.64, u * 0.07, u * 0.02);
    g.fill();
    g.stroke();
    for (const x of [0.22, 0.74]) { g.beginPath(); g.rect(u * x, top + u * 0.07, u * 0.04, ground - top - u * 0.07); g.fill(); g.stroke(); }
    if (rel === 'on') thing(u * 0.5, top - u * 0.12, 0.26);
  } else {
    const top = u * 0.46;
    if (rel === 'behind') thing(u * 0.7, ground - u * 0.17, 0.3);
    g.fillStyle = '#d9a679';
    g.beginPath();
    g.roundRect(u * 0.2, top, u * 0.44, ground - top, u * 0.02);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(u * 0.42, top);
    g.lineTo(u * 0.42, top + u * 0.1);
    g.stroke();
    if (rel === 'on') thing(u * 0.42, top - u * 0.12, 0.26);
  }
}

// Cards are drawn with the browser's text engine so Devanagari matras join correctly.
// `count` draws that many of `icon` in a grid; `shape` draws a turned shape; `bare` leaves out the flower.
export function cardTexture({ text, icon, count, shape, bar, swatch, scene, bare = false, petal = '#ffb3d9', size = 256, font = LATIN }) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const mid = size / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (!bare) {
    g.fillStyle = petal;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.ellipse(mid + Math.cos(a) * size * 0.3, mid + Math.sin(a) * size * 0.3, size * 0.2, size * 0.2, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.arc(mid, mid, size * 0.34, 0, 7);
    g.fill();
  }
  g.fillStyle = '#5b3a8c';
  if (scene) {
    drawScene(g, scene, size);
  } else if (swatch) {
    drawSwatch(g, swatch, size);
  } else if (shape) {
    drawShape(g, shape.kind, mid, size, shape.turn);
  } else if (bar) {
    drawBar(g, bar, size);
  } else if (count) {
    const cols = count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const cell = (size * 0.62) / Math.max(cols, rows, 2);
    g.font = `${cell * 0.85}px ${EMOJI_FONT}`;
    for (let i = 0; i < count; i++) {
      const inRow = Math.min(cols, count - Math.floor(i / cols) * cols);
      g.fillText(icon, mid + ((i % cols) - (inRow - 1) / 2) * cell, mid + (Math.floor(i / cols) - (rows - 1) / 2) * cell + cell * 0.04);
    }
  } else if (icon) {
    // Two pictures side by side (a phrase's cat and bed) are drawn smaller so both stay inside the card.
    const pictures = (icon.match(/\p{Extended_Pictographic}/gu) ?? []).length;
    g.font = `${size * (bare ? 0.8 : pictures > 1 ? 0.27 : 0.4)}px ${EMOJI_FONT}`;
    g.fillText(icon, mid, mid + size * 0.02);
  } else {
    g.font = `700 ${size * (String(text).length > 2 ? 0.32 : 0.42)}px ${font}`;
    g.fillText(text, mid, mid + size * 0.02);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function emojiTexture(emoji, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${size * 0.75}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.fillText(emoji, size / 2, size / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// An emoji cut out like a real sticker - a white border that follows its outline and a soft shadow.
export function stickerTexture(emoji, size = 160) {
  const glyph = document.createElement('canvas');
  glyph.width = glyph.height = size;
  const g1 = glyph.getContext('2d');
  g1.textAlign = 'center';
  g1.textBaseline = 'middle';
  g1.font = `${size * 0.62}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g1.fillText(emoji, size / 2, size / 2 + size * 0.04);
  const edge = document.createElement('canvas');
  edge.width = edge.height = size;
  const g2 = edge.getContext('2d');
  const b = size * 0.05;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g2.drawImage(glyph, Math.cos(a) * b, Math.sin(a) * b); }
  g2.globalCompositeOperation = 'source-in';
  g2.fillStyle = '#ffffff';
  g2.fillRect(0, 0, size, size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(91,58,140,0.45)';
  g.shadowBlur = size * 0.05;
  g.shadowOffsetY = size * 0.025;
  g.drawImage(edge, 0, 0);
  g.shadowColor = 'transparent';
  g.drawImage(glyph, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
