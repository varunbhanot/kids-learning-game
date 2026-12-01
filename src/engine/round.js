// One prompt: she taps choices until she finds the right one. A miss never costs
// anything; after two misses the right answer glows so the round always ends well.
export const GLOW_AFTER_MISSES = 2;

export function createRound(targetId, optionIds) {
  return { targetId, optionIds, misses: 0, done: false };
}

export function tap(round, id) {
  if (round.done) return { result: 'ignored' };
  if (id === round.targetId) {
    round.done = true;
    return { result: 'right', misses: round.misses };
  }
  round.misses += 1;
  return { result: 'miss', misses: round.misses, glow: round.misses >= GLOW_AFTER_MISSES };
}

export const shouldGlow = (round) => round.misses >= GLOW_AFTER_MISSES;
