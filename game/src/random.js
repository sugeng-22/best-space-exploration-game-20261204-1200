// Starward Survey — deterministic randomness. One seeded generator drives the
// whole sector, so a seed always builds the same stars, planets and finds,
// and the ?shot= scenes render identically on every machine.

/** mulberry32: a small, fast, seedable PRNG with a 32-bit state. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max], both ends included. */
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of a non-empty array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** True with probability p. */
export function chance(rng, p) {
  return rng() < p;
}

/** A name built from syllables, so every sector christens its own places. */
export function coinedName(rng, parts, minParts, maxParts) {
  const count = intRange(rng, minParts, maxParts);
  let name = '';
  for (let i = 0; i < count; i += 1) name += pick(rng, parts);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
