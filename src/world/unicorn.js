import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });

// Mithu: a small unicorn with fairy wings, built from plain three.js shapes.
export function buildUnicorn() {
  const g = new THREE.Group();
  const white = mat('#fff7ff');
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), white);
  body.scale.set(1.25, 0.85, 0.8);
  body.position.y = 1.45;
  g.add(body);
  for (const [x, z] of [[-0.55, 0.3], [0.55, 0.3], [-0.55, -0.3], [0.55, -0.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.9, 6), white);
    leg.position.set(x, 0.55, z);
    g.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 6), mat('#e8b8ff'));
    hoof.position.set(x, 0.08, z);
    g.add(hoof);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1, 7), white);
  neck.position.set(0.85, 2.0, 0);
  neck.rotation.z = -0.55;
  g.add(neck);
  const head = new THREE.Group();
  head.position.set(1.2, 2.5, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), white);
  head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat('#ffe3f1'));
  muzzle.position.set(0.38, -0.15, 0);
  head.add(muzzle);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 6), mat('#ffd54a', { emissive: '#ffb300', emissiveIntensity: 0.4 }));
  horn.position.set(0.12, 0.72, 0);
  horn.rotation.z = -0.25;
  head.add(horn);
  for (const z of [-0.2, 0.2]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat('#3b2a5a'));
    eye.position.set(0.3, 0.1, z * 1.7);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 5), white);
    ear.position.set(-0.1, 0.5, z * 1.6);
    head.add(ear);
  }
  g.add(head);
  const rainbow = ['#ff8fb1', '#ffb86b', '#fff08a', '#9be8a0', '#8fd3ff', '#c4a3ff'];
  rainbow.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), mat(c));
    m.position.set(0.82 - i * 0.12, 3.0 - i * 0.16, 0);
    g.add(m);
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), mat(c));
    t.position.set(-1.15 - i * 0.1, 1.9 - i * 0.22, 0);
    g.add(t);
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: '#cfe8ff', transparent: true, opacity: 0.7, side: THREE.DoubleSide, emissive: '#a5d5ff', emissiveIntensity: 0.3,
  });
  const wings = [];
  for (const z of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.CircleGeometry(0.7, 6), wingMat);
    wing.scale.set(1, 1.3, 1);
    wing.position.set(0.1, 2.0, z * 0.55);
    wing.rotation.y = z * 0.8;
    g.add(wing);
    wings.push(wing);
  }
  g.userData.wings = wings;
  g.userData.head = head;
  g.userData.hit = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
  g.userData.hit.position.set(0.2, 1.8, 0);
  g.add(g.userData.hit);
  return g;
}
