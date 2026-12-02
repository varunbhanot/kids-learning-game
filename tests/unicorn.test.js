import { describe, it, expect } from 'vitest';
import { buildUnicorn } from '../src/world/unicorn.js';

// Plan spec for Mithu (KILG-32, look A): she blinks, her mouth opens while she talks, and a right answer shows happy closed eyes.
const faceParts = (g) => {
  const out = { eyeScales: [], happy: [], open: null };
  g.userData.head.traverse((o) => {
    if (o.geometry?.type === 'TorusGeometry' && o.geometry.parameters.radius === 0.11) out.happy.push(o);
    if (o.geometry?.type === 'SphereGeometry' && o.geometry.parameters.radius === 0.1) out.open = o;
  });
  return out;
};

describe('Mithu face', () => {
  it('blinks briefly and opens her eyes again', () => {
    const m = buildUnicorn();
    const eye = () => m.userData.head.children.find((c) => c.type === 'Group' && c.children.length === 5).scale.y;
    m.userData.update(0.08, 'idle');
    expect(eye()).toBeLessThan(0.2);
    m.userData.update(1.0, 'idle');
    expect(eye()).toBe(1);
  });
  it('opens her mouth while talking and smiles when quiet', () => {
    const m = buildUnicorn();
    const { open } = faceParts(m);
    m.userData.update(1, 'idle');
    expect(open.visible).toBe(false);
    m.userData.update(1, 'talk');
    expect(open.visible).toBe(true);
  });
  it('closes her eyes into happy arcs when cheering', () => {
    const m = buildUnicorn();
    const { happy } = faceParts(m);
    m.userData.update(1, 'idle');
    expect(happy.every((h) => !h.visible)).toBe(true);
    m.userData.update(1, 'cheer');
    expect(happy).toHaveLength(2);
    expect(happy.every((h) => h.visible)).toBe(true);
  });
});
