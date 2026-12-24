/** A well-mixed hash of a few numbers: the choices of furniture come from here, not from the random stream, so they never shift other draws. */
export function hash(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h = Math.imul(h ^ (v + 0x9e3779b9), 0x01000193);
    h ^= h >>> 15;
  }
  return h >>> 0;
}
