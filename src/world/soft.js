// The island drawn in Mithu's own style - toon shading with three tones,
// a soft ink outline, and round shapes with enough segments that no facet shows.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A cluster of balls as one mesh plus one outline mesh: two draw calls however many balls.
export function puffs(balls, color, w = 0.045, seg = 24) {
  const g = new THREE.Group();
  const body = mergeGeometries(balls.map(([x, y, z, r, sz = 1]) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.67)).scale(1, 1, sz).translate(x, y, z)));
  const hull = mergeGeometries(balls.map(([x, y, z, r, sz = 1]) => new THREE.SphereGeometry(r + w, seg, Math.round(seg * 0.67)).scale(1, 1, (r * sz + w) / (r + w)).translate(x, y, z)));
  g.add(new THREE.Mesh(body, toon(color)), new THREE.Mesh(hull, INK));
  return g;
}

const tones = (() => {
  const data = new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: tones, ...extra });
export const INK = new THREE.MeshBasicMaterial({ color: '#7a5aa6', side: THREE.BackSide });

// Inverted-hull outline sized per axis from the geometry's box, so flat and tall shapes get an even line.
export function outlined(mesh, w = 0.05) {
  const g = mesh.geometry;
  g.computeBoundingBox();
  const s = new THREE.Vector3();
  g.boundingBox.getSize(s);
  const o = new THREE.Mesh(g, INK);
  o.scale.set(...['x', 'y', 'z'].map((k) => (s[k] / 2 + w) / Math.max(s[k] / 2, 1e-3)));
  mesh.add(o);
  return mesh;
}

// A cushion: a disc whose top and bottom edges are rounded (radius `c`), turned on a lathe.
export function cushion(rTop, rBottom, h, c, seg = 56) {
  const pts = [new THREE.Vector2(0, -h / 2)];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 5; i++) { const a = a0 + ((a1 - a0) * i) / 5; pts.push(new THREE.Vector2(cx + Math.cos(a) * c, cy + Math.sin(a) * c)); } };
  arc(rBottom - c, -h / 2 + c, -Math.PI / 2, 0);
  arc(rTop - c, h / 2 - c, 0, Math.PI / 2);
  pts.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(pts, seg);
}

export function softTree(color) {
  const t = new THREE.Group();
  const trunk = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.9, 4, 12), toon('#c79a7a')), 0.035);
  trunk.position.y = 0.6;
  t.add(trunk, puffs([[0, 1.75, 0, 0.78], [-0.45, 1.45, 0.15, 0.55], [0.45, 1.5, 0.1, 0.58], [0.05, 2.25, -0.05, 0.5]], color));
  return t;
}

export function softFlower(color) {
  const f = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.8, 2, 8), toon('#5bbf6a'));
  stem.position.y = 0.5;
  f.add(stem);
  const head = new THREE.Group();
  head.position.y = 1.05;
  head.rotation.x = -0.5;
  head.add(puffs(Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0.17, 0.55]; }), color, 0.025, 14));
  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), toon('#ffe27a'));
  mid.position.z = 0.06;
  mid.scale.z = 0.6;
  head.add(mid);
  f.add(head);
  return f;
}

export function softBarn() {
  const b = new THREE.Group();
  const walls = outlined(new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.6, 1.8, 5, 0.28), toon('#ffb3c6')), 0.05);
  b.add(walls);
  const roofGeo = new THREE.CylinderGeometry(1.32, 1.32, 2.0, 40, 1, false, -Math.PI / 2, Math.PI);
  roofGeo.rotateX(-Math.PI / 2);
  const roof = outlined(new THREE.Mesh(roofGeo, toon('#c4a3ff')), 0.05);
  roof.position.y = 0.72;
  b.add(roof);
  const door = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.9, 0.1, 4, 0.12), toon('#e58aa6'));
  door.position.set(0, -0.32, 0.92);
  b.add(door);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), toon('#fff3b0', { emissive: '#ffe08a', emissiveIntensity: 0.3 }));
  win.position.set(0, 0.95, 0.96);
  b.add(win);
  return b;
}

// Round, soft-edged dots for the sparkles and stars, in place of square points.
export function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#ffffffff');
  grad.addColorStop(0.45, '#ffffffcc');
  grad.addColorStop(1, '#ffffff00');
  g.fillStyle = grad;
  g.beginPath(); g.arc(32, 32, 32, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export { RoundedBoxGeometry };
