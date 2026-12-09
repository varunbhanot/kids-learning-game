// The skill ladder: each play spot has rungs of harder kinds of question after the first games. A rung opens
// once 12 items of the rung before it (all of them, when it has fewer) have each been right on two different
// days, so one lucky streak never opens it. Pure, so the opening rule and every item list can be tested.
// Reach: the new UKG rungs and then the Class 1 rungs, each opening only after the one before it is known.
import { daysRightCount } from './adaptive.js';
import { farmOrder } from './numeracy.js';
import { BLEND_WORDS, DIGRAPHS, DIGRAPH_WORDS, TRICKY_WORDS, ENGLISH_PHRASES } from '../data/phonics.js';
import { JOIN_WORDS, MATRA_WORDS, WORDS2, WORDS3, MATRA_SHORT_WORDS, MATRA_LONG_WORDS, HINDI_PHRASES, eligibleWords } from '../data/akshar.js';

export const OPEN_AFTER = 12; // items of the rung before that must be right on two days
export const OPEN_DAYS = 2;
const MIN_WORDS = 3; // a word rung with fewer makeable words stays asleep

const rung = (def) => ({ ...def, subject: def.subject ?? `rung:${def.kind}` });
const farm = (def) => rung({ ...def, spot: 'farm', subject: `farm:${def.kind}` });

// Word lists for the rungs that read words; `words` carries the aksharas (or letters) each word needs.
export const POND_WORD_LISTS = { join: JOIN_WORDS, matra: MATRA_WORDS, words2: WORDS2, words3: WORDS3, matrashort: MATRA_SHORT_WORDS, matralong: MATRA_LONG_WORDS, hphrase: HINDI_PHRASES };

// `after.total` is how many items the rung before has, so a short list opens the next rung when all are right.
export const RUNGS = [
  rung({ kind: 'read', spot: 'garden', tier: 'ukg', label: 'Read a word', icon: '📚', after: { subject: 'blend', total: () => BLEND_WORDS.length } }),
  rung({ kind: 'digraph', spot: 'garden', tier: 'class1', label: 'Sounds sh ch th', icon: '🐚', after: { subject: 'rung:read', total: () => BLEND_WORDS.length } }),
  rung({ kind: 'dwords', spot: 'garden', tier: 'class1', label: 'Words with sh ch th', icon: '🚢', after: { subject: 'rung:digraph', total: () => DIGRAPHS.length } }),
  rung({ kind: 'tricky', spot: 'garden', tier: 'class1', label: 'Tricky words', icon: '🪄', after: { subject: 'rung:dwords', total: () => DIGRAPH_WORDS.length } }),
  rung({ kind: 'gphrase', spot: 'garden', tier: 'class1', label: 'Short phrases', icon: '📜', after: { subject: 'rung:tricky', total: () => TRICKY_WORDS.length } }),

  rung({ kind: 'words2', spot: 'pond', tier: 'ukg', label: 'More two-letter words', icon: '🌿', after: { subject: 'join', total: () => JOIN_WORDS.length } }),
  rung({ kind: 'words3', spot: 'pond', tier: 'ukg', label: 'Three-letter words', icon: '🌾', after: { subject: 'rung:words2', total: () => WORDS2.length } }),
  rung({ kind: 'matrashort', spot: 'pond', tier: 'class1', label: 'ि ी ु ू words', icon: '🪷', after: { subject: 'matra', total: () => MATRA_WORDS.length } }),
  rung({ kind: 'matralong', spot: 'pond', tier: 'class1', label: 'े ै ो ौ ं words', icon: '🌺', after: { subject: 'rung:matrashort', total: () => MATRA_SHORT_WORDS.length } }),
  rung({ kind: 'hphrase', spot: 'pond', tier: 'class1', label: 'Short phrases', icon: '📜', after: { subject: 'rung:matralong', total: () => MATRA_LONG_WORDS.length } }),

  farm({ kind: 'neighbours', tier: 'ukg', label: 'Before and after', icon: '↔️', after: { subject: 'farm:numeral', total: (c) => farmOrder('numeral', c.cap).length } }),
  farm({ kind: 'same', tier: 'ukg', label: 'Same groups', icon: '🟰', after: { subject: 'farm:compare', total: () => farmOrder('compare').length } }),
  farm({ kind: 'length', tier: 'ukg', label: 'Longer and taller', icon: '📏', after: { subject: 'farm:same', total: () => farmOrder('same').length } }),
  farm({ kind: 'picture', tier: 'ukg', label: 'Shapes in pictures', icon: '🖼️', after: { subject: 'farm:shape', total: () => farmOrder('shape').length } }),
  farm({ kind: 'addten', tier: 'class1', label: 'Add and take to 20', icon: '🔟', after: { subject: 'farm:add', total: () => farmOrder('add').length } }),
  farm({ kind: 'tens', tier: 'class1', label: 'Tens and ones', icon: '📦', after: { subject: 'farm:addten', total: (c) => farmOrder('addten', c.cap).length } }),
  farm({ kind: 'skip', tier: 'class1', label: 'Count in jumps', icon: '🦘', after: { subject: 'farm:tens', total: (c) => farmOrder('tens', c.cap).length } }),
];

export const rungByKind = (kind) => RUNGS.find((r) => r.kind === kind);
export const rungsOf = (spot) => RUNGS.filter((r) => r.spot === spot);
export const spotOfKind = (kind) => rungByKind(kind)?.spot ?? null;

// The items a rung can ask, easiest first. Word rungs offer only words whose letters she has met.
export function rungOrder(r, { progress, cap = 100 }) {
  const met = (name) => new Set(progress.subjects[name]?.introduced ?? []);
  switch (r.kind) {
    case 'read': { const m = met('phonics'); return BLEND_WORDS.filter((w) => [...w.word].every((l) => m.has(l))).map((w) => w.word); }
    case 'digraph': return DIGRAPHS.map((d) => d.sound);
    case 'dwords': return DIGRAPH_WORDS.map((d) => d.word);
    case 'tricky': return TRICKY_WORDS.slice();
    case 'gphrase': return ENGLISH_PHRASES.map((p) => p.phrase);
    case 'words2': case 'words3': case 'matrashort': case 'matralong': case 'hphrase':
      return eligibleWords(POND_WORD_LISTS[r.kind], met('akshar')).map((w) => w.word);
    default: return farmOrder(r.kind, cap);
  }
}

// Open when the rung before has enough items right on two days, and (for words) enough of them can be made.
export function rungOpen(r, ctx) {
  const before = ctx.progress.subjects[r.after.subject];
  const need = Math.min(OPEN_AFTER, r.after.total(ctx));
  if (!before || need <= 0 || daysRightCount(before, OPEN_DAYS) < need) return false;
  return r.spot === 'farm' || rungOrder(r, ctx).length >= MIN_WORDS;
}

// A closed rung shows as a sleeping door once she has begun the rung before it, and not sooner, so the menu never fills with doors far ahead.
export function rungVisible(r, ctx) {
  return rungOpen(r, ctx) || (ctx.progress.subjects[r.after.subject]?.completed ?? 0) > 0;
}

export const openRungs = (ctx) => RUNGS.filter((r) => rungOpen(r, ctx));

// Rungs that have opened and that Mithu has not yet announced on the island.
export const unannounced = (ctx) => openRungs(ctx).filter((r) => !ctx.progress.woke?.[r.kind]);
