import { describe, it, expect } from 'vitest';
import { buildFarmPrompt, feedLayout } from '../src/activities/farm.js';
import { farmOrder, FARM_KINDS } from '../src/engine/numeracy.js';
import { rowRects, MIN_TAP } from '../src/world/layout.js';
import { STRINGS } from '../src/data/strings.js';
import { SCENES } from '../src/data/scenes.js';
import { sceneSay, feedSay } from '../src/data/variety.js';

// Intent: approved plan - "a tablet or phone" and "tap targets are at least 72 CSS pixels":
// nothing in a farm prompt may leave the screen, cover a button, overlap another thing, or be too small to tap.
// [width, height, how many bananas feeding can ask for on this screen]; landscape phones are short.
const SCREENS = [[1180, 820, 20], [820, 1180, 20], [1024, 768, 20], [768, 1024, 20], [844, 390, 17], [390, 844, 20], [667, 375, 11], [375, 667, 19],
  // landscape Android phones with the browser bar showing
  [740, 300, 6], [667, 300, 5], [900, 310, 8]];

function lcg(seed = 5) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const only = (id) => ({ introduced: [id], items: { [id]: { step: 0, seen: 0, right: 0, missed: 0 } }, cycle: [], missStreak: 0, completed: 0, lastId: null });

// Everything a prompt puts on screen at any moment: its cards, the cards added later, and where bananas are given.
function rectsOf(spec, w, h) {
  const all = [...spec.cards, ...spec.script.flatMap((s) => s.add ?? [])];
  const rows = rowRects(all.filter((c) => !c.at).length, w, h);
  let row = 0;
  const rects = all.map((c) => {
    if (!c.at) return { id: c.id, still: false, ...rows[row++] };
    return { id: c.id, still: !!c.still, x: (c.at.x + 0.5) * w, y: (0.5 - c.at.y) * h, size: c.at.size * Math.min(w, h) };
  });
  for (const [i, g] of (spec.layout?.given ?? []).entries()) rects.push({ id: `given${i}`, still: true, ...g });
  return rects;
}
const box = (r) => ({ l: r.x - r.size / 2, r: r.x + r.size / 2, t: r.y - r.size / 2, b: r.y + r.size / 2 });
const hit = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

function problems(spec, w, h) {
  const rects = rectsOf(spec, w, h);
  const buttons = [{ l: 0, r: 210, t: 0, b: 98 }, { l: w - 110, r: w, t: 0, b: 98 }, { l: w - 60, r: w, t: h - 60, b: h }];
  const out = [];
  rects.forEach((r, i) => {
    const b = box(r);
    if (b.l < -1 || b.t < -1 || b.r > w + 1 || b.b > h + 1) out.push(`${r.id} leaves the screen`);
    if (buttons.some((x) => hit(b, x))) out.push(`${r.id} covers a button`);
    if (!r.still && r.size < MIN_TAP - 0.5) out.push(`${r.id} is ${Math.round(r.size)}px`);
    for (const o of rects.slice(i + 1)) if (hit(b, box(o))) out.push(`${r.id} overlaps ${o.id}`);
  });
  return out;
}

describe('farm layouts fit any tablet or phone', () => {
  for (const [w, h, feedMax] of SCREENS) {
    it(`${w}x${h}: every activity, every item, keeps things on screen, apart and tappable`, () => {
      for (const kind of FARM_KINDS.filter((k) => k !== 'feed')) {
        for (const id of farmOrder(kind, 100).slice(0, kind === 'numeral' ? 100 : 80)) {
          for (let i = 0; i < 4; i++) {
            const spec = buildFarmPrompt(kind, only(id), { lang: 'en', T: STRINGS.en, cap: 100, rng: lcg(i + 3), w, h });
            expect(problems(spec, w, h), `${kind} ${id}`).toEqual([]);
          }
        }
      }
    });

    it(`${w}x${h}: feeding keeps the bunny, tray and given bananas apart for every count the screen can hold`, () => {
      const fitting = [];
      for (let n = 1; n <= 20; n++) {
        if (!feedLayout(n, w, h)) continue;
        fitting.push(n);
        const spec = buildFarmPrompt('feed', only(n), { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(1), w, h });
        expect(spec.view().need).toBe(n);
        expect(problems(spec, w, h), `feed ${n}`).toEqual([]);
      }
      expect(fitting).toEqual(Array.from({ length: feedMax }, (_, i) => i + 1));
    });
  }

  it('feeding on a screen too small for any count still builds a prompt with a bunny and bananas', () => {
    for (const [w, h] of [[740, 300], [300, 200]]) {
      const spec = buildFarmPrompt('feed', only(1), { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(1), w, h });
      expect(spec.cards.map((c) => c.id)).toContain('bunny');
      expect(spec.cards.filter((c) => c.id.startsWith('b') && c.id !== 'bunny').length).toBeGreaterThanOrEqual(2);
    }
  });

  it('feeding never asks for more bananas than the screen can lay out', () => {
    const sub = { introduced: [3, 9, 20], items: Object.fromEntries([3, 9, 20].map((n) => [n, { step: 0, seen: 0, right: 0, missed: 0 }])), cycle: [], missStreak: 0, completed: 0, lastId: null };
    for (let i = 0; i < 40; i++) {
      const spec = buildFarmPrompt('feed', sub, { lang: 'en', T: STRINGS.en, cap: 20, rng: lcg(i), w: 844, h: 390 });
      expect(feedLayout(spec.view().need, 844, 390)).not.toBeNull();
    }
  });
});

describe('Hindi sentences follow the count', () => {
  // Intent (variety pack): a scene's sentence agrees with the noun and the count, in Hindi.
  it('one duck, one bird and one apple use the singular, and two use the plural', () => {
    expect(sceneSay('hi', 'here', SCENES.duck, 1).map((p) => p.text)).toEqual(['एक', 'बत्तख तालाब में तैर रही है।']);
    expect(sceneSay('hi', 'join', SCENES.duck, 1).map((p) => p.text)).toEqual(['एक', 'और बत्तख आ जाती है।']);
    expect(sceneSay('hi', 'here', SCENES.bird, 1).map((p) => p.text)).toEqual(['एक', 'चिड़िया बाड़ पर बैठी है।']);
    expect(sceneSay('hi', 'go', SCENES.bird, 1).map((p) => p.text)).toEqual(['एक', 'चिड़िया उड़ जाती है।']);
    expect(sceneSay('hi', 'here', SCENES.duck, 2).map((p) => p.text)).toEqual(['दो', 'बत्तखें तालाब में तैर रही हैं।']);
    expect(sceneSay('hi', 'go', SCENES.bird, 2).map((p) => p.text)).toEqual(['दो', 'चिड़ियाँ उड़ जाती हैं।']);
    expect(sceneSay('hi', 'go', SCENES.star, 3).map((p) => p.text)).toEqual(['तीन', 'तारे उड़ जाते हैं।']);
    expect(sceneSay('hi', 'join', SCENES.apple, 1).map((p) => p.text)).toEqual(['एक', 'और सेब आ जाता है।']);
    expect(feedSay('hi', { ...SCENES.apple, taker: 'bunny' }, 1, () => 0).map((p) => p.text).slice(1, 3)).toEqual(['एक', 'सेब']);
    expect(feedSay('hi', { ...SCENES.apple, taker: 'bunny' }, 2, () => 0).map((p) => p.text).slice(1, 3)).toEqual(['दो', 'सेब']);
    expect(feedSay('hi', { ...SCENES.carrot, taker: 'bunny' }, 2, () => 0).map((p) => p.text).slice(1, 3)).toEqual(['दो', 'गाजरें']);
  });
  it('English follows the count too', () => {
    expect(sceneSay('en', 'here', SCENES.star, 1).map((p) => p.text)).toEqual(['one', 'star is twinkling in the sky.']);
    expect(sceneSay('en', 'join', SCENES.star, 2).map((p) => p.text)).toEqual(['two', 'more stars appear.']);
    expect(sceneSay('en', 'go', SCENES.bird, 1).map((p) => p.text)).toEqual(['one', 'bird flies away.']);
    expect(sceneSay('en', 'go', SCENES.bird, 4).map((p) => p.text)).toEqual(['four', 'birds fly away.']);
  });
});
