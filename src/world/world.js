import * as THREE from 'three';
import { buildUnicorn } from './unicorn.js';
import { cardTexture, emojiTexture, stickerTexture } from './textures.js';
import { cardPx as choiceCardPx } from './layout.js';
import { toon, outlined, cushion, softTree, softFlower, softBarn, dotTexture } from './soft.js';
import { LOOK } from '../look.js';
import { createGrowth } from './grow.js';
import { PLACES } from '../engine/garden.js';
import { SPOTS as REGISTRY, spotById } from '../engine/spots.js';

const cutout = LOOK.sticker_look === 'cutout';
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });
const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const SPOTS = {
  garden: { pos: new THREE.Vector3(-5.5, 0, 1.5) },
  pond: { pos: new THREE.Vector3(5.5, 0, 1.5) },
  farm: { pos: new THREE.Vector3(0, 0, 5.2) },
  nest: { pos: new THREE.Vector3(0, 0, -3.2) },
};
const DAY = { sky: new THREE.Color('#bfe6ff'), light: new THREE.Color('#fff4e0'), sea: new THREE.Color('#8fe0e6') };
const DUSK = { sky: new THREE.Color('#ff9ec4'), light: new THREE.Color('#ffb48a'), sea: new THREE.Color('#7a6fc0') };
const ease = (t) => t * t * (3 - 2 * t);

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = DAY.sky.clone();
  scene.fog = new THREE.Fog(DAY.sky.clone(), 30, 60);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  scene.add(camera);
  const hemi = new THREE.HemisphereLight('#ffffff', '#d9b3ff', 1.1);
  const sun = new THREE.DirectionalLight(DAY.light.clone(), 2);
  sun.position.set(6, 12, 8);
  scene.add(hemi, sun);

  const sea = new THREE.Mesh(new THREE.CircleGeometry(60, 40), mat(DAY.sea.clone(), { flatShading: false }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.6;
  scene.add(sea);
  const island = new THREE.Mesh(cushion(10.6, 12.2, 1.6, 0.55), toon('#ffe9b8'));
  island.position.y = -0.8;
  scene.add(island);
  const grass = outlined(new THREE.Mesh(cushion(9.7, 10.1, 0.5, 0.24), toon('#b9f0b0')), 0.05);
  grass.position.y = 0;
  scene.add(grass);

  const interactive = [];
  const tweens = [];
  const clock = { t: 0 };

  // Rainbow arch and cotton-candy trees
  ['#ff8fb1', '#ffb86b', '#fff08a', '#9be8a0', '#8fd3ff', '#c4a3ff'].forEach((c, i) => {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7 - i * 0.35, 0.18, 10, 64, Math.PI), toon(c));
    arch.position.set(0, 0, -7.5);
    scene.add(arch);
  });
  const tree = (x, z, color) => {
    const t = softTree(color);
    t.position.set(x, 0.2, z);
    scene.add(t);
  };
  [[-8, -3, '#ffb3d9'], [8, -3, '#d9b3ff'], [-8.5, 5, '#b3e6ff'], [8.2, 5.2, '#ffd9b3'], [-3, -6, '#ffb3d9'], [3.5, -6, '#d9b3ff']]
    .forEach(([x, z, c]) => tree(x, z, c));

  // Nest
  const nest = new THREE.Group();
  const ring = outlined(new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.4, 14, 40), toon('#d9a679')), 0.04);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.4;
  nest.add(ring);
  for (const [x, z, c] of [[-0.4, 0, '#ffd1e8'], [0.4, 0.2, '#d1e8ff'], [0, -0.4, '#e8d1ff']]) {
    const egg = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), toon(c)), 0.03);
    egg.scale.y = 1.3;
    egg.position.set(x, 0.6, z);
    nest.add(egg);
  }
  nest.position.copy(SPOTS.nest.pos).setY(0.2);
  scene.add(nest);

  // Spots: garden (flowers), pond (water + fairy), farm (barn + bunny); every friend is awake
  const spotHit = (name, pos, radius) => {
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 3, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(pos).setY(1.5);
    hit.userData.spot = name;
    interactive.push(hit);
    scene.add(hit);
  };
  const garden = new THREE.Group();
  garden.userData.tapId = 'garden';
  garden.position.copy(SPOTS.garden.pos);
  const bed = new THREE.Mesh(cushion(3, 3.2, 0.3, 0.14), toon('#c9f5c0'));
  bed.position.y = 0.25;
  garden.add(bed);
  ['#ff8fb1', '#fff08a', '#c4a3ff', '#8fd3ff', '#ffb86b', '#ff8fb1', '#9be8a0'].forEach((c, i) => {
    const a = (i / 7) * Math.PI * 2;
    const f = softFlower(c);
    f.position.set(Math.cos(a) * 2.2, 0.3, Math.sin(a) * 2.2);
    garden.add(f);
  });
  scene.add(garden);
  spotHit('garden', SPOTS.garden.pos, 3.2);

  const emojiSprite = (parent, emoji) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(emoji, 128), transparent: true }));
    s.scale.set(1.4, 1.4, 1);
    s.position.y = 1.1;
    parent.add(s);
  };
  const pond = new THREE.Group();
  pond.userData.tapId = 'pond';
  pond.position.copy(SPOTS.pond.pos);
  const water = outlined(new THREE.Mesh(cushion(2.8, 2.9, 0.22, 0.1), toon('#7fd8ff')), 0.04);
  water.position.y = 0.3;
  pond.add(water);
  for (const [x, z] of [[-1, 0.5], [0.8, -0.7], [1.2, 0.9]]) {
    const pad = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 40, 1, false, 0.3, Math.PI * 1.8), toon('#7fe0a0')), 0.025);
    pad.position.set(x, 0.45, z);
    pond.add(pad);
  }
  emojiSprite(pond, '🧚');
  scene.add(pond);
  spotHit('pond', SPOTS.pond.pos, 3.2);

  const farm = new THREE.Group();
  farm.userData.tapId = 'farm';
  farm.position.copy(SPOTS.farm.pos);
  const barn = softBarn();
  barn.position.set(-1.3, 1, -0.4);
  farm.add(barn);
  const farmFriend = new THREE.Group();
  farmFriend.position.x = 1.4;
  farm.add(farmFriend);
  emojiSprite(farmFriend, '🐇'); // the farm bunny is awake, like the pond fairy
  farm.scale.setScalar(0.75);
  scene.add(farm);
  spotHit('farm', SPOTS.farm.pos, 3);

  // What she has learned: buds and blooms at the three play spots
  const growth = createGrowth({ garden, pond, farm, tween: (d, step, done) => tween(d, step, done), counts: PLACES });

  // A spot beyond the garden, pond and farm stands on the island as a pad with its picture on it, tapped like them.
  // Its own part may dress the place further; the nest and the rainbow arch are already there.
  const placed = new Set(['garden', 'pond', 'farm']);
  const drawn = [garden, pond, farm]; // what she can see and tap on the island: the three scenes, each added place, and Mithu
  function addPlace(spot) {
    if (placed.has(spot.id)) return;
    placed.add(spot.id);
    const group = new THREE.Group();
    group.userData.tapId = spot.id;
    group.position.set(spot.place.x, 0, spot.place.z);
    // The pad is drawn as wide as the place is tappable, so what she sees is what answers.
    const pad = outlined(new THREE.Mesh(cushion(spot.place.radius * 2, spot.place.radius * 2, 0.2, 0.1), toon('#fff3c9')), 0.035);
    pad.position.y = 0.2;
    group.add(pad);
    emojiSprite(group, spot.icon);
    scene.add(group);
    drawn.push(group);
    spotHit(spot.id, new THREE.Vector3(spot.place.x, 0, spot.place.z), spot.place.radius);
  }

  // The spot Mithu has just suggested glows on the ground until she picks or goes elsewhere.
  const glowRing = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.9, 40), new THREE.MeshBasicMaterial({ color: '#fff176', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.32;
  glowRing.visible = false;
  scene.add(glowRing);
  let glowing = false;
  function glowSpot(id) {
    glowing = !!id;
    glowRing.visible = glowing;
    if (!id) return;
    const { x, z } = placeVector(id);
    glowRing.position.x = x;
    glowRing.position.z = z;
  }

  // Mithu
  const mithu = buildUnicorn();
  mithu.position.copy(SPOTS.nest.pos).add(new THREE.Vector3(1.8, 0.2, 1));
  mithu.rotation.y = -0.6;
  scene.add(mithu);
  interactive.push(mithu.userData.hit);
  mithu.userData.hit.userData.mithu = true;
  mithu.userData.tapId = 'mithu';
  drawn.push(mithu);
  const mithuHome = mithu.position.clone();

  // Twinkling fairy lights
  const sparkleGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 90; i++) pts.push((Math.random() - 0.5) * 24, 1 + Math.random() * 7, (Math.random() - 0.5) * 20);
  sparkleGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const dot = dotTexture();
  const sparkles = new THREE.Points(sparkleGeo, new THREE.PointsMaterial({ color: '#fff7b0', size: 0.32, transparent: true, opacity: 0.8, map: dot, depthWrite: false }));
  scene.add(sparkles);

  // Night sky stars, hidden until sunset
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 120; i++) sp.push((Math.random() - 0.5) * 70, 10 + Math.random() * 18, -10 - Math.random() * 25);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.5, transparent: true, opacity: 0, map: dot, depthWrite: false }));
  scene.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 40, 30), new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, opacity: 0 }));
  moon.position.set(-8, 11, -20);
  scene.add(moon);

  // Stage: choice cards carried in front of the camera
  const stage = new THREE.Group();
  camera.add(stage);
  let cards = [];

  // Camera shots
  const shots = {
    island: { pos: new THREE.Vector3(0, 11, 16), look: new THREE.Vector3(0, 0.5, 0) },
    garden: { pos: new THREE.Vector3(-4.5, 5.2, 11.5), look: new THREE.Vector3(-5, 1.2, 1) },
    pond: { pos: new THREE.Vector3(4.5, 5.2, 11.5), look: new THREE.Vector3(5, 1.2, 1) },
    farm: { pos: new THREE.Vector3(0, 5.2, 14.5), look: new THREE.Vector3(0, 1.2, 5) },
  };
  // A spot added later has no hand-set shot: the camera frames its place from the front, as for the farm.
  const placeVector = (name) => {
    const p = SPOTS[name]?.pos ?? (() => { const { x, z } = spotById(name, REGISTRY).place; return new THREE.Vector3(x, 0, z); })();
    return p.clone();
  };
  const placeShot = (name) => {
    const p = placeVector(name);
    return { pos: new THREE.Vector3(p.x * 0.8, 5.2, p.z + 9.5), look: new THREE.Vector3(p.x, 1.2, p.z) };
  };
  let look = shots.island.look.clone();
  camera.position.copy(shots.island.pos);
  camera.lookAt(look);

  function tween(duration, step, done) {
    if (reduceMotion()) { step(1); done?.(); return; }
    tweens.push({ t: 0, duration, step, done });
  }

  function flyTo(name) {
    const from = camera.position.clone();
    const fromLook = look.clone();
    const to = shots[name] ?? placeShot(name);
    tween(1.4, (k) => {
      const e = ease(k);
      camera.position.lerpVectors(from, to.pos, e);
      look.lerpVectors(fromLook, to.look, e);
      camera.lookAt(look);
    });
    const dest = name === 'island' ? mithuHome : placeVector(name).add(new THREE.Vector3(2.4, 0.2, -2.2));
    const m0 = mithu.position.clone();
    tween(1.2, (k) => mithu.position.lerpVectors(m0, dest, ease(k)));
  }

  function layoutStage() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dist = 6;
    const visH = 2 * dist * Math.tan((camera.fov * Math.PI) / 360);
    const cardPx = choiceCardPx(w, h);
    const cardWorld = (cardPx / h) * visH;
    const rowCards = cards.filter((c) => !c.at);
    const n = rowCards.length;
    const gap = cardWorld * 0.18;
    const total = n * cardWorld + (n - 1) * gap;
    const visW = visH * camera.aspect;
    let row = 0;
    cards.forEach((c, i) => {
      if (c.at) {
        c.full = (c.at.size * Math.min(w, h) / h) * visH;
        c.goal.set(c.at.x * visW, c.at.y * visH, -dist + i * 0.001);
      } else {
        c.full = cardWorld;
        c.goal.set(-total / 2 + cardWorld / 2 + row++ * (cardWorld + gap), -visH * 0.2, -dist + i * 0.001);
      }
      if (!c.placed) { c.base.copy(c.goal); c.placed = true; }
    });
    stage.position.set(0, 0, 0);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    layoutStage();
  }
  addEventListener('resize', resize);

  function clearStage() {
    for (const c of cards) disposeCard(c);
    cards = [];
  }

  // items: [{ id, text?, icon?, count?, shape?, bare?, petal?, still?, at? }]
  // `at` places a card by fraction of the screen ({ x, y, size }, y up) instead of in the choice row;
  // `still` cards are things to look at, not to tap.
  function addCards(items) {
    items.forEach((it, i) => {
      const material = new THREE.MeshBasicMaterial({ map: cardTexture(it), transparent: true });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      mesh.userData.card = it.id;
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 28), new THREE.MeshBasicMaterial({ color: '#fff176', transparent: true, opacity: 0 }));
      halo.position.z = -0.01;
      mesh.add(halo);
      stage.add(mesh);
      if (!it.still) interactive.push(mesh);
      cards.push({ id: it.id, mesh, halo, at: it.at, base: new THREE.Vector3(), goal: new THREE.Vector3(), glow: false, wiggleT: -1, bloomT: -1, born: clock.t + Math.min(i, 6) * 0.12 });
      mesh.scale.setScalar(0.001);
    });
    layoutStage();
  }
  function showCards(items) {
    clearStage();
    addCards(items);
  }
  function disposeCard(c) {
    stage.remove(c.mesh);
    const i = interactive.indexOf(c.mesh);
    if (i >= 0) interactive.splice(i, 1);
    c.mesh.material.map?.dispose();
    c.mesh.material.dispose();
    c.mesh.geometry.dispose();
    c.halo.geometry.dispose();
    c.halo.material.dispose();
  }
  // Slides a card to a new place; the frame loop eases it there.
  function moveCard(id, at) {
    const c = cardById(id);
    if (!c) return;
    c.at = at;
    layoutStage();
  }
  // The card objects are captured now: if the stage is cleared and refilled before the flight ends,
  // cards of the new prompt that share these ids must stay.
  function flyAway(ids) {
    const gone = cards.filter((c) => ids.includes(c.id));
    gone.forEach((c) => moveCard(c.id, { x: 0.75, y: 0.75, size: 0.05 }));
    tween(1.2, () => {}, () => {
      gone.filter((c) => cards.includes(c)).forEach(disposeCard);
      cards = cards.filter((c) => !gone.includes(c));
    });
  }
  const cardById = (id) => cards.find((c) => c.id === id);
  const wiggle = (id) => { const c = cardById(id); if (c) c.wiggleT = 0; };
  const bloom = (id) => { const c = cardById(id); if (c) c.bloomT = 0; };
  const glow = (id) => { const c = cardById(id); if (c) c.glow = true; };

  // Sticker placement around the island
  const stickerGroup = new THREE.Group();
  scene.add(stickerGroup);
  // One texture per sticker picture, and an outer band of two rings, so play spots stay clear.
  const stickerMaps = new Map();
  // 48 slots; a later sticker replaces the one drawn in its slot, so draw calls stay bounded
  // while every sticker stays saved and counted.
  const SLOTS = 48;
  const slotSprites = new Map();
  function addSticker(emoji, index) {
    const slot = index % SLOTS;
    const old = slotSprites.get(slot);
    if (old) { stickerGroup.remove(old); old.material.dispose(); }
    if (!stickerMaps.has(emoji)) stickerMaps.set(emoji, cutout ? stickerTexture(emoji, 160) : emojiTexture(emoji, 128));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: stickerMaps.get(emoji), transparent: true }));
    const ringIndex = slot % 24;
    const ringNo = Math.floor(slot / 24);
    const a = (ringIndex / 24) * Math.PI * 2 + ringNo * 0.13;
    const r = 8.9 + (ringNo % 2) * 0.5;
    s.position.set(Math.cos(a) * r, 0.9, Math.sin(a) * r * 0.9);
    s.scale.set(0.9, 0.9, 1);
    s.userData.k = cutout ? 1.15 : 0.9;
    s.userData.bob = Math.random() * 6;
    stickerGroup.add(s);
    slotSprites.set(slot, s);
    s.scale.setScalar(0.01);
    tween(0.8, (k) => s.scale.setScalar(s.userData.k * ease(k)));
  }

  function clearStickers() {
    for (const s of [...stickerGroup.children]) { stickerGroup.remove(s); s.material.dispose(); }
    slotSprites.clear();
  }

  let talking = false;
  let night = 0;
  let nightTarget = 0;
  function setNight(on) { nightTarget = on ? 1 : 0; }
  let cheerUntil = 0;
  function setTalking(on) { talking = on; }
  // Mithu shows her happy closed eyes and open mouth for a few seconds after a right answer.
  function cheer(seconds = 2.5) { cheerUntil = clock.t + seconds; }

  // Taps
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  // A tap goes to the nearest thing drawn under the finger: a place's pad or picture, a scene's flower or barn, or
  // Mithu's body. Only a tap that lands on nothing drawn falls back to the tall invisible targets, where the one
  // whose centre is nearest where the ray meets the ground wins, and Mithu's wide box answers only outside every
  // place, so a target in front never swallows the place behind it.
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  const onGround = new THREE.Vector3();
  const tapIdOf = (obj) => { for (let o = obj; o; o = o.parent) if (o.userData.tapId) return o.userData.tapId; return null; };
  function pickIsland(hits) {
    const seen = ray.intersectObjects(drawn, true).find((h) => h.object.material?.visible !== false);
    const id = seen && tapIdOf(seen.object);
    if (id) return id === 'mithu' ? { mithu: true } : { spot: id };
    const targets = hits.filter((h) => h.object.userData.spot);
    if (targets.length && ray.ray.intersectPlane(ground, onGround)) {
      const gap = (h) => Math.hypot(h.object.position.x - onGround.x, h.object.position.z - onGround.z);
      const near = targets.filter((h) => gap(h) <= h.object.geometry.parameters.radiusTop).sort((a, b) => gap(a) - gap(b))[0];
      if (near) return { spot: near.object.userData.spot };
    }
    if (hits.some((h) => h.object.userData.mithu)) return { mithu: true };
    return targets[0] ? { spot: targets[0].object.userData.spot } : null;
  }
  function pick(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(interactive, false);
    // The cards are drawn over the scene, so a card the ray crosses is tapped even when an island target lies nearer.
    const card = hits.find((h) => h.object.userData.card);
    return card ? { card: card.object.userData.card } : pickIsland(hits);
  }
  const screenOf = (obj) => {
    const v = obj.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  };
  const cardIds = () => cards.map((c) => c.id);
  // A card still popping in is drawn too small to be hit; tests wait on this before tapping.
  const cardReady = (id) => { const c = cardById(id); return !!c && c.mesh.scale.x >= c.full * 0.95; };
  const cardScreen = (id) => { const c = cardById(id); return c ? screenOf(c.mesh) : null; };

  function frame(dt) {
    clock.t += dt;
    const t = clock.t;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.duration);
      tw.step(k);
      if (k >= 1) { tweens.splice(i, 1); tw.done?.(); }
    }
    mithu.userData.wings.forEach((w, i) => { w.rotation.x = Math.sin(t * (talking ? 9 : 2.5) + i) * 0.25; });
    mithu.userData.update(t, clock.t < cheerUntil ? 'cheer' : talking ? 'talk' : 'idle');
    mithu.userData.head.rotation.z = talking ? Math.sin(t * 8) * 0.12 : Math.sin(t) * 0.04;
    stickerGroup.children.forEach((s) => { s.position.y = 0.9 + Math.sin(t + s.userData.bob) * 0.12; });
    sparkles.material.opacity = 0.5 + Math.sin(t * 2) * 0.3;
    sea.position.y = -0.6 + Math.sin(t * 0.8) * 0.05;

    night += (nightTarget - night) * Math.min(1, dt * 0.6);
    const k = night;
    scene.background.lerpColors(DAY.sky, DUSK.sky, k);
    scene.fog.color.copy(scene.background);
    sun.color.lerpColors(DAY.light, DUSK.light, k);
    sun.intensity = 2 - k * 1.3;
    hemi.intensity = 1.1 - k * 0.5;
    sea.material.color.lerpColors(DAY.sea, DUSK.sea, k);
    stars.material.opacity = Math.max(0, k * 1.4 - 0.4);
    moon.material.opacity = Math.max(0, k * 1.4 - 0.4);

    if (glowing) glowRing.material.opacity = reduceMotion() ? 0.7 : 0.55 + Math.sin(t * 4) * 0.3;
    for (const c of cards) {
      const m = c.mesh;
      const born = Math.min(1, Math.max(0, (t - c.born) * 2.2));
      const full = c.full;
      let pop = 1;
      let rot = 0;
      if (c.bloomT >= 0) { c.bloomT += dt; const b = Math.min(1, c.bloomT / 0.7); pop = 1 + Math.sin(b * Math.PI) * 0.35; rot = Math.sin(b * Math.PI * 2) * 0.2; }
      if (c.wiggleT >= 0) { c.wiggleT += dt; const w = c.wiggleT / 0.6; rot = w < 1 ? Math.sin(w * Math.PI * 6) * 0.22 * (1 - w) : 0; if (w >= 1) c.wiggleT = -1; }
      if (c.glow) { pop *= 1 + Math.sin(t * 5) * 0.06; c.halo.material.opacity = 0.65 + Math.sin(t * 5) * 0.3; }
      m.rotation.z = rot;
      c.base.lerp(c.goal, 1 - Math.exp(-dt * 9));
      m.position.copy(c.base);
      m.position.y += Math.sin(t * 1.4 + c.born) * 0.04;
      m.scale.setScalar(full * ease(born) * pop);
    }
    renderer.render(scene, camera);
  }
  let last = performance.now();
  function loop(now) {
    frame(Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  }
  resize();
  requestAnimationFrame(loop);

  return {
    flyTo, addPlace, glowSpot, setGrowth: growth.set, showCards, addCards, moveCard, flyAway,
    clearStage, wiggle, bloom, glow, addSticker, clearStickers, setNight, setTalking, cheer, pick,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    spotScreen: (id, dx = 0, y = 0.5, dz = 0) => { const v = placeVector(id).add(new THREE.Vector3(dx, 0, dz)).setY(y).project(camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; },
    mithuScreen: () => screenOf(mithu.userData.hit),
    cardScreen, cardIds, cardReady, get stickerCount() { return stickerGroup.children.length; },
  };
}
