/** Small seeded generator (mulberry32), so a lesson replays the same way in tests and on screen. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zipf-like pick: item 0 is the most popular one. */
export function zipf(rng: () => number, n: number, skew = 1): number {
  let total = 0;
  for (let k = 1; k <= n; k++) total += 1 / k ** skew;
  let r = rng() * total;
  for (let k = 1; k <= n; k++) {
    r -= 1 / k ** skew;
    if (r <= 0) return k - 1;
  }
  return n - 1;
}
