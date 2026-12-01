import * as THREE from 'three';

export const LATIN = '"Andika", "Comic Sans MS", sans-serif';
export const DEVANAGARI = '"Noto Sans Devanagari", sans-serif';

// Cards are drawn with the browser's text engine so Devanagari matras join correctly.
export function cardTexture({ text, icon, petal = '#ffb3d9', size = 256, font = LATIN }) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const mid = size / 2;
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
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#5b3a8c';
  if (icon) {
    g.font = `${size * 0.4}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.fillText(icon, mid, mid + size * 0.02);
  } else {
    g.font = `700 ${size * 0.42}px ${font}`;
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
