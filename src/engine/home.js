// What the grown-up corner suggests for off the screen, and the goodnight mission. Pure and keyed by the day
// number, so the corner shows the same idea and mission Mithu says that day. Nothing here checks or scores.
import { HOME_IDEAS, MISSIONS } from '../data/home.js';
import { openSpots } from './spots.js';

const MISSION_STRIDE = 7; // coprime with the 30 missions, so a month never repeats one

export const missionFor = (day) => MISSIONS[(day * MISSION_STRIDE) % MISSIONS.length];

// The spot she played most recently within the last week (the longer stretch wins a same-day tie), or null.
function lastPlayedSpot(progress, day, spots) {
  const open = new Set(openSpots(spots).map((s) => s.id));
  for (let d = day; d > day - 7; d--) {
    const today = Object.entries(progress.played?.[d] ?? {}).filter(([id, seconds]) => open.has(id) && seconds > 0);
    if (today.length) return today.sort((a, b) => b[1] - a[1])[0][0];
  }
  return null;
}

// One try-at-home idea for today, from the spot she played last; an idea about nothing in particular when
// she has played nothing in a week.
export function homeIdea(progress, day, spots) {
  const spot = lastPlayedSpot(progress, day, spots);
  const list = HOME_IDEAS.filter((i) => i.spot === (spot ?? 'any'));
  const pool = list.length ? list : HOME_IDEAS.filter((i) => i.spot === 'any');
  return { spot, text: pool[day % pool.length].text };
}
