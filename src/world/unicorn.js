import * as THREE from 'three';

// Mithu rebuilt from three.js shapes with a face.
// Chibi proportions, big shiny eyes, a smile, rosy cheeks, smooth toon shading, a soft outline,
// curly rainbow mane and tail, spiral horn, rounded wings. Face looks along local +x.

const tones = (() => {
  const data = new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: tones, ...extra });
const INK = '#7a5aa6';
const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
function outlined(mesh, w = 0.035) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  const s = mesh.scale;
  o.scale.set(1 + w / (s.x * 0.5 || 1), 1 + w / (s.y * 0.5 || 1), 1 + w / (s.z * 0.5 || 1));
  mesh.add(o);
  return mesh;
}
const ball = (r, color, seg = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), toon(color));

export function buildUnicorn({ mood = 'idle' } = {}) {
  const g = new THREE.Group();
  const WHITE = '#fffafe';
  const body = outlined(ball(0.82, WHITE));
  body.scale.set(1.18, 0.92, 0.86);
  body.position.y = 1.2;
  g.add(body);
  for (const [x, z] of [[-0.5, 0.36], [0.5, 0.36], [-0.5, -0.36], [0.5, -0.36]]) {
    const leg = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), toon(WHITE)));
    leg.position.set(x, 0.52, z);
    g.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 16), toon('#d9b8ff'));
    hoof.position.set(x, 0.12, z);
    g.add(hoof);
  }

  // Head: big and round, turned toward the viewer.
  const head = new THREE.Group();
  head.position.set(0.95, 2.2, 0);
  const skull = outlined(ball(0.78, WHITE, 36));
  skull.scale.set(1.0, 0.94, 0.96);
  head.add(skull);
  const muzzle = ball(0.42, '#ffe3f0');
  muzzle.scale.set(0.8, 0.72, 1.05);
  muzzle.position.set(0.55, -0.3, 0);
  head.add(muzzle);
  for (const z of [-0.15, 0.15]) {
    const nostril = ball(0.035, '#e7a3c4', 10);
    nostril.position.set(0.86, -0.24, z);
    head.add(nostril);
  }
  // Smile on the muzzle: a half ring, or a closed happy arc when cheering; an open mouth when talking.
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 24, Math.PI), new THREE.MeshBasicMaterial({ color: '#6b3d6e' }));
  smile.position.set(0.83, -0.42, 0);
  smile.rotation.set(0, Math.PI / 2, Math.PI);
  head.add(smile);
  const open = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: '#c2507a' }));
  open.scale.set(0.4, 0.8, 1.1);
  open.position.set(0.83, -0.45, 0);
  open.visible = false;
  head.add(open);

  // Eyes: dark and glossy with two highlights; a closed upward arc for a cheer.
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(0.62, 0.02, side * 0.36);
    eye.lookAt(new THREE.Vector3(3, 0.2, side * 1.9).add(head.position).sub(head.position));
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), new THREE.MeshBasicMaterial({ color: '#2b1d4a' }));
    iris.scale.set(0.95, 1.25, 0.45);
    eye.add(iris);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    shine.position.set(-0.04 * side, 0.08, 0.06);
    eye.add(shine);
    const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    shine2.position.set(0.04 * side, -0.07, 0.06);
    eye.add(shine2);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 16, Math.PI * 0.45), new THREE.MeshBasicMaterial({ color: '#2b1d4a' }));
    lash.rotation.z = side > 0 ? Math.PI * 0.12 : Math.PI * 0.43;
    lash.position.z = 0.03;
    eye.add(lash);
    const happy = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 20, Math.PI), new THREE.MeshBasicMaterial({ color: '#2b1d4a' }));
    happy.position.z = 0.04;
    happy.visible = false;
    eye.add(happy);
    head.add(eye);
    eyes.push({ eye, iris, shine, shine2, lash, happy });
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), new THREE.MeshBasicMaterial({ color: '#ff9ec7', transparent: true, opacity: 0.75 }));
    cheek.position.set(0.66, -0.24, side * 0.5);
    cheek.lookAt(new THREE.Vector3(2, -0.6, side * 1.9));
    cheek.scale.y = 0.7;
    head.add(cheek);
    const ear = outlined(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.38, 16), toon(WHITE)));
    ear.position.set(-0.12, 0.7, side * 0.42);
    ear.rotation.x = side * 0.45;
    head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 12), toon('#ffc2dd'));
    inner.position.set(0.06, -0.03, 0);
    ear.add(inner);
  }
  // Spiral horn: a gold cone wrapped by thin rings.
  const horn = new THREE.Group();
  horn.position.set(0.22, 0.78, 0);
  horn.rotation.z = -0.3;
  const hornMat = toon('#ffd54a', { emissive: '#ffb300', emissiveIntensity: 0.25 });
  const cone = outlined(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.72, 20), hornMat), 0.02);
  cone.position.y = 0.3;
  horn.add(cone);
  for (let i = 0; i < 3; i++) {
    const r = 0.13 - i * 0.035;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 20), toon('#fff3b0', { emissive: '#ffcf40', emissiveIntensity: 0.2 }));
    ring.position.y = 0.06 + i * 0.18;
    ring.rotation.x = Math.PI / 2 + 0.35;
    horn.add(ring);
  }
  head.add(horn);
  // Rainbow mane: puffs from the forehead over the head and down the neck.
  const RAINBOW = ['#ff9ec4', '#ffbf80', '#fff08a', '#a8eba8', '#9dd8ff', '#c9a8ff'];
  const maneAt = [[0.35, 0.62, 0.22, 0.2], [0.05, 0.8, 0, 0.27], [-0.32, 0.7, 0, 0.29], [-0.6, 0.42, 0, 0.29], [-0.78, 0.08, 0, 0.27], [-0.86, -0.28, 0, 0.25]];
  maneAt.forEach(([x, y, z, r], i) => {
    for (const s of z ? [-1, 1] : [1]) {
      const puff = outlined(ball(r, RAINBOW[i]), 0.02);
      puff.position.set(x, y, z * s);
      head.add(puff);
    }
  });
  head.rotation.y = -0.75; // face turned toward the viewer
  g.add(head);
  // Tail: rainbow curls.
  [[-1.0, 1.45, 0.24], [-1.22, 1.3, 0.24], [-1.4, 1.08, 0.22], [-1.5, 0.82, 0.2], [-1.45, 0.58, 0.18], [-1.3, 0.42, 0.16]].forEach(([x, y, r], i) => {
    const p = outlined(ball(r, RAINBOW[i]), 0.02);
    p.position.set(x, y, 0);
    g.add(p);
  });
  // Rounded wings: three lobes, pale blue with a pink edge.
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(-0.1, 0.5, 0.0, 0.95, 0.35, 1.05);
  wingShape.bezierCurveTo(0.5, 0.95, 0.55, 0.85, 0.65, 0.8);
  wingShape.bezierCurveTo(0.8, 0.8, 0.95, 0.65, 0.95, 0.5);
  wingShape.bezierCurveTo(1.05, 0.45, 1.05, 0.2, 0.9, 0.15);
  wingShape.bezierCurveTo(0.6, 0.05, 0.3, 0.0, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 24);
  const wingMat = new THREE.MeshToonMaterial({ color: '#cfe6ff', gradientMap: tones, side: THREE.DoubleSide, emissive: '#b8dcff', emissiveIntensity: 0.25 });
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.05, 1.75, side * 0.5);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.scale.set(-0.95, 0.95, 0.95);
    wing.rotation.x = -side * 0.5;
    pivot.add(wing);
    const edge = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color: '#ffb3d9', side: THREE.DoubleSide }));
    edge.scale.set(1.06, 1.06, 1);
    edge.position.z = -0.01 * side;
    wing.add(edge);
    g.add(pivot);
    wings.push(pivot);
  }

  let current = '';
  function setMood(m) {
    if (m === current) return;
    current = m;
    const cheer = m === 'cheer';
    const talk = m === 'talk';
    for (const e of eyes) {
      e.iris.visible = !cheer; e.shine.visible = !cheer; e.shine2.visible = !cheer; e.lash.visible = !cheer; e.happy.visible = cheer;
    }
    open.visible = talk || cheer;
    open.scale.set(0.4, cheer ? 1.1 : 0.8, cheer ? 1.4 : 1.1);
    smile.visible = !talk && !cheer;
  }
  // Called each frame with the clock in seconds: a short blink every ~4 s, and the mouth flaps while talking.
  function update(t, m) {
    setMood(m);
    const phase = t % 4.2;
    const lid = m !== 'cheer' && phase < 0.16 ? Math.max(0.08, Math.abs(phase - 0.08) / 0.08) : 1;
    for (const e of eyes) e.eye.scale.y = lid;
    if (m === 'talk') open.scale.y = 0.45 + Math.abs(Math.sin(t * 9)) * 0.7;
  }
  setMood(mood);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0.2, 1.8, 0);
  g.add(hit);
  g.userData = { wings, head, setMood, update, hit };
  return g;
}
