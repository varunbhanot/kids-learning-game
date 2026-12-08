// Picks from a list so the same thing never comes twice in a row for one key: the same question gets a
// different phrasing, the same letter a different picture. Remembering only the last pick keeps it simple;
// with one choice there is nothing to rotate.
export function createRotator() {
  const last = new Map();
  return {
    pick(key, list, rng = Math.random) {
      if (list.length <= 1) return list[0];
      const others = list.filter((x) => x !== last.get(key));
      const chosen = others[Math.floor(rng() * others.length)];
      last.set(key, chosen);
      return chosen;
    },
    reset() { last.clear(); },
  };
}

export const rotator = createRotator();
