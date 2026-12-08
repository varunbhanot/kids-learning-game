import { BOX_KNOWN, START_COUNT } from './adaptive.js';

const NEXT_UP = 4;
const MIXED_MIN = 2; // one slip is not a pattern
const MIXED_MAX = 5;

// What the grown-up corner says about one subject: items she knows, is learning, meets next, and the pairs
// she often mixes up. Pure, so the words can be tested; the child never sees any of it.
export function subjectView(sub, order, show = String) {
  const introduced = sub?.introduced ?? [];
  const items = sub?.items ?? {};
  const known = introduced.filter((id) => (items[id].box ?? 0) >= BOX_KNOWN);
  const learning = introduced.filter((id) => (items[id].box ?? 0) < BOX_KNOWN);
  const met = new Set(introduced);
  // A subject nobody has played yet starts with its first items, as createSubject will introduce them.
  const next = introduced.length ? order.filter((id) => !met.has(id)) : order.slice(START_COUNT);
  const pairs = new Map();
  for (const id of introduced) {
    for (const [other, n] of Object.entries(items[id].confused ?? {})) {
      const key = [String(id), other].sort().join('\u0000');
      pairs.set(key, (pairs.get(key) ?? 0) + n);
    }
  }
  const mixed = [...pairs].filter(([, n]) => n >= MIXED_MIN).sort((a, b) => b[1] - a[1]).slice(0, MIXED_MAX)
    .map(([key]) => key.split('\u0000').map((x) => show(x)).join(' and '));
  return {
    played: introduced.length > 0,
    known: known.map(show),
    learning: learning.map(show),
    next: next.slice(0, NEXT_UP).map(show),
    mixed,
  };
}

// Merge the subjects of one play spot into one view; `parts` are { label, sub, order, show }.
export function spotView(parts) {
  const views = parts.map((p) => ({ label: p.label, ...subjectView(p.sub, p.order, p.show) }));
  const join = (key) => views.filter((v) => v[key].length).map((v) => (views.length > 1 ? `${v.label}: ${v[key].join(' ')}` : v[key].join(' '))).join('; ');
  return {
    played: views.some((v) => v.played),
    known: join('known'),
    learning: join('learning'),
    next: join('next'),
    mixed: views.filter((v) => v.mixed.length).map((v) => v.mixed.join(', ')).join('; '),
  };
}
