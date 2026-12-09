// The grown-up corner's learning map: one row for each NEP curricular goal, with the play spots that practise
// it, what she knows and is learning there (from the same view as "What she knows"), the minutes she played each
// spot in the last 7 days, and, where the screen cannot judge fairly, one plain example of what her class level
// looks like at home. Pure, so the words can be tested from a real save; the child never sees any of it.
import { NEP_GOALS } from '../data/nep.js';
import { spotView } from './overview.js';
import { tagOf, openSpots, SPOTS } from './spots.js';
import { minutesPlayed } from './progress.js';

const RED_GREEN_DAYS = 3;
const mixDays = (sub, a, b) => new Set([...(sub?.items?.[a]?.confusedOn?.[b] ?? []), ...(sub?.items?.[b]?.confusedOn?.[a] ?? [])]).size;

// "A few girls in a thousand see red and green differently": a plain note once she has mixed the two up on
// 3 or more days. A spot lists the pair in `redGreen` as { subject, a, b } (one per language, since each
// language is tracked apart); the note names the colour words no further than that.
export function colourNote(progress, spots = SPOTS) {
  const pairs = openSpots(spots).flatMap((s) => s.redGreen ?? []);
  const lasting = pairs.some((p) => mixDays(progress.subjects[p.subject], p.a, p.b) >= RED_GREEN_DAYS);
  return lasting
    ? 'She has mixed up red and green on 3 or more days. A few girls in a thousand see these two colours differently; if you wonder, an eye check can tell.'
    : null;
}

// `parts` are { subject, label, sub, order, show } for every subject the game tracks (built by the page from her
// save); a goal's view joins the parts whose subject carries that goal's tag.
export function learningMap({ parts, progress, day, spots = SPOTS, goals = NEP_GOALS }) {
  const open = openSpots(spots);
  const rows = goals.map((goal) => {
    const mine = parts.filter((p) => tagOf(p.subject, spots)?.goal === goal.code);
    const practising = open.filter((s) => s.subjects.some((name) => tagOf(name, spots)?.goal === goal.code));
    const view = mine.length ? spotView(mine.map((p) => ({ label: p.label, sub: p.sub, order: p.order, show: p.show }))) : null;
    return {
      code: goal.code,
      words: goal.words,
      domain: goal.domain,
      spots: practising.map((s) => ({ id: s.id, name: s.name, minutes: minutesPlayed(progress, s.id, day, 7) })),
      view,
      leftToYou: !goal.tracked,
      example: goal.example,
    };
  });
  return { rows, note: colourNote(progress, spots) };
}
