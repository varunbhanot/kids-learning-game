// Play ends gently: once the set length has passed, the current round finishes
// and then the island turns to sunset. Nothing about the time is ever shown.
export function createWindDown(now = () => Date.now()) {
  return { startedAt: null, now, asleep: false };
}

export function markPlaying(w) {
  if (w.startedAt === null) w.startedAt = w.now();
}

export function timeIsUp(w, playMinutes) {
  if (!playMinutes || w.startedAt === null) return false;
  return w.now() - w.startedAt >= playMinutes * 60_000;
}

// Called between rounds. Returns true when it is time for sunset.
export function checkAtRoundEnd(w, playMinutes) {
  if (w.asleep) return false;
  if (timeIsUp(w, playMinutes)) {
    w.asleep = true;
    return true;
  }
  return false;
}
