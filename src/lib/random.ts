/** FNV-1a: any text -> 32-bit PRNG state */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Repeatable PRNG (mulberry32) in [0, 1). Not for security. */
export function createRandom(seed: string): () => number {
  let state = hash(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Fresh seed, short enough to read aloud and type back */
export function randomSeed(): string {
  return crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
}
