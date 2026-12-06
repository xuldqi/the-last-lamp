// A small seeded random number generator, so a screenshot seed always paints the same
// rain, the same lightning and the same waves.

export function createRandom(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** A deterministic pick from an array, using the seeded generator. */
export function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}
