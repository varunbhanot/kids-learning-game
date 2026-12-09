// What she has learned, grown on the island: a bud for each item she has got, a bloom for each she knows.
// Garden flowers and pond lotuses are instanced meshes (a handful of draw calls however many are grown), farm
// plants and animals are sprites. A place is never drawn empty: until its item is got, there is simply nothing there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, INK } from './soft.js';
import { emojiTexture } from './textures.js';

const PAL = ['#ff8fb1', '#fff08a', '#c4a3ff', '#8fd3ff', '#ffb86b', '#ff9ec4', '#a7e8b0'];
const LOTUS = ['#ffc2dc', '#ffffff', '#e3c9ff', '#ffd6e8'];
const POP = 0.9; // seconds a new bud or bloom takes to appear
const ease = (t) => t * t * (3 - 2 * t);

// Places spiral outwards from the spot's centre so the first ones to grow sit close together at the middle.
const spiral = (k, step) => { const r = step * Math.sqrt(k + 0.5); const a = k * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r]; };

const ball = (x, y, z, r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 6).scale(sx, sy, sz).translate(x, y, z);
const paint = (g, hex) => {
  const c = new THREE.Color(hex);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};

// A flower head facing up and a little forward: five petals round a warm centre.
function flowerGeos() {
  const petals = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return paint(ball(Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2, 0.17, 1, 0.55, 1), '#ffffff'); });
  const heart = paint(ball(0, 0.07, 0, 0.12, 1, 0.6, 1), '#ffd35a');
  const hull = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return ball(Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2, 0.2, 1, 0.6, 1); });
  return { bloom: mergeGeometries([...petals, heart]), hull: mergeGeometries(hull), bud: paint(ball(0, 0, 0, 0.15, 0.85, 1.3, 0.85), '#ffffff'), budHull: ball(0, 0, 0, 0.19, 0.85, 1.3, 0.85) };
}

// A lotus lies on the water: two rings of flat petals round a warm centre; its bud is a closed teardrop.
function lotusGeos() {
  const ring = (n, r, y, size, tilt) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + tilt; return [Math.cos(a) * r, y, Math.sin(a) * r, size]; });
  const spec = [...ring(6, 0.3, 0.02, 0.2, 0), ...ring(5, 0.17, 0.1, 0.17, 0.5)];
  const petals = spec.map(([x, y, z, s]) => paint(ball(x, y, z, s, 1, 0.4, 1), '#ffffff'));
  const heart = paint(ball(0, 0.12, 0, 0.1, 1, 0.8, 1), '#ffd35a');
  const hull = spec.map(([x, y, z, s]) => ball(x, y, z, s + 0.035, 1, 0.45, 1));
  return { bloom: mergeGeometries([...petals, heart]), hull: mergeGeometries(hull), bud: paint(ball(0, 0.1, 0, 0.17, 0.8, 1.35, 0.8), '#ffffff'), budHull: ball(0, 0.1, 0, 0.21, 0.8, 1.35, 0.8) };
}

const tint = (mesh) => { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return mesh; };

// One kind of plant for one spot. A place has a stem (garden only), a bud and a bloom; the stage decides which
// of them is full size. Each place owns one slot in every instanced mesh, so a change rewrites only its own slot.
function plantSet({ parent, geos, count, positions, colors, stemHeight, headY, tilt, baseY }) {
  const group = new THREE.Group();
  group.position.y = baseY;
  parent.add(group);
  const mk = (geo, material, colored) => {
    const m = new THREE.InstancedMesh(geo, material, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (colored) for (let i = 0; i < count; i++) m.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const vtx = () => toon('#ffffff', { vertexColors: true });
  const stems = stemHeight ? mk(new THREE.CapsuleGeometry(0.045, stemHeight, 2, 8), toon('#5bbf6a'), false) : null;
  const bloom = mk(geos.bloom, vtx(), true);
  const bloomHull = mk(geos.hull, INK, false);
  const bud = mk(geos.bud, vtx(), true);
  const budHull = mk(geos.budHull, INK, false);
  const m4 = new THREE.Matrix4();
  const tiltQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0));
  const none = new THREE.Quaternion();
  const put = (mesh, i, x, y, z, q, sx, sy, sz) => {
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz)));
    mesh.setMatrixAt(i, m4);
    mesh.instanceMatrix.needsUpdate = true;
  };
  // grow: 0 to 1, how far the stem has risen; the bud and bloom scales are their own pop.
  // An instance scaled to nothing still costs its triangles, so a mesh nobody needs is not drawn at all.
  const on = { stem: new Set(), bloom: new Set(), bud: new Set() };
  const mark = (kind, i, scale) => (scale > 0.001 ? on[kind].add(i) : on[kind].delete(i));
  const draw = (i, bloomScale, budScale, grow) => {
    const [x, z] = positions[i];
    const y = headY * grow;
    if (stems) put(stems, i, x, 0.05 + (stemHeight / 2 + 0.05) * grow, z, none, 1, grow, 1);
    put(bloom, i, x, y, z, tiltQ, bloomScale, bloomScale, bloomScale);
    put(bloomHull, i, x, y, z, tiltQ, bloomScale, bloomScale, bloomScale);
    put(bud, i, x, y, z, tiltQ, budScale, budScale, budScale);
    put(budHull, i, x, y, z, tiltQ, budScale, budScale, budScale);
    mark('stem', i, grow);
    mark('bloom', i, bloomScale);
    mark('bud', i, budScale);
    if (stems) stems.visible = on.stem.size > 0;
    bloom.visible = bloomHull.visible = on.bloom.size > 0;
    bud.visible = budHull.visible = on.bud.size > 0;
  };
  for (let i = 0; i < count; i++) draw(i, 0, 0, 0);
  return { draw };
}

// Farm plants and animals as emoji sprites on a field in front of the barn: a sprout or a footprint, then the thing itself.
const FARM_FRIENDS = [
  ['🌱', '🥕'], ['🥚', '🐥'], ['🌱', '🌻'], ['🐾', '🐑'], ['🌱', '🍓'], ['🥚', '🦆'],
  ['🌱', '🌽'], ['🐾', '🐄'], ['🌱', '🍅'], ['🥚', '🐔'], ['🌱', '🍆'], ['🐾', '🐖'],
];
const farmSpot = (k) => [-3.15 + (k % 8) * 0.9, 0.6 + Math.floor(k / 8) * 0.7];

export function createGrowth({ garden, pond, farm, tween, counts }) {
  const gPos = Array.from({ length: counts.garden }, (_, k) => spiral(k, 0.5));
  const pPos = Array.from({ length: counts.pond }, (_, k) => spiral(k, 0.52));
  const gardenSet = plantSet({ parent: garden, geos: flowerGeos(), count: counts.garden, positions: gPos, colors: PAL, stemHeight: 0.7, headY: 0.92, tilt: -0.35, baseY: 0.3 });
  const pondSet = plantSet({ parent: pond, geos: lotusGeos(), count: counts.pond, positions: pPos, colors: LOTUS, stemHeight: 0, headY: 0.43, tilt: 0, baseY: 0 });

  const maps = new Map();
  const sprite = (emoji) => {
    if (!maps.has(emoji)) maps.set(emoji, emojiTexture(emoji, 128));
    return maps.get(emoji);
  };
  const farmSprites = Array.from({ length: counts.farm }, (_, k) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite(FARM_FRIENDS[k % FARM_FRIENDS.length][0]), transparent: true }));
    const [x, z] = farmSpot(k);
    s.position.set(x, 0.55, z);
    s.scale.setScalar(0.0001);
    s.visible = false;
    farm.add(s);
    return s;
  });

  const shown = { garden: [], pond: [], farm: [] };
  const setters = {
    garden: (k, stage, e) => gardenSet.draw(k, stage === 2 ? e : 0, stage === 1 ? e : stage === 2 ? 1 - e : 0, stage === 0 ? 0 : 1),
    pond: (k, stage, e) => pondSet.draw(k, stage === 2 ? e : 0, stage === 1 ? e : stage === 2 ? 1 - e : 0, 1),
    farm: (k, stage, e) => {
      const s = farmSprites[k];
      s.visible = stage > 0; // an ungrown place costs no draw call
      const friend = FARM_FRIENDS[k % FARM_FRIENDS.length];
      const map = sprite(friend[stage === 2 ? 1 : 0]);
      if (s.material.map !== map) { s.material.map = map; s.material.needsUpdate = true; }
      s.scale.setScalar(stage === 0 ? 0.0001 : (stage === 2 ? 0.78 : 0.5) * (0.0001 + e));
      s.position.y = 0.55 + (stage === 2 ? 0.1 : 0);
    },
  };

  // Set what is grown. A place that fills in animates (a short pop, after `delay` seconds so it happens once the
  // camera has arrived); a place that empties, which only a reset causes, is cleared at once.
  function set(growth, { instant = false, delay = 0 } = {}) {
    for (const spot of Object.keys(setters)) {
      growth[spot].forEach((stage, k) => {
        const before = shown[spot][k] ?? 0;
        if (stage === before && k in shown[spot]) return;
        shown[spot][k] = stage;
        if (instant || stage < before) return void setters[spot](k, stage, 1);
        setters[spot](k, before, 1);
        const total = delay + POP;
        tween(total, (kk) => setters[spot](k, stage, ease(Math.max(0, kk * total - delay) / POP)));
      });
    }
  }
  return { set };
}
