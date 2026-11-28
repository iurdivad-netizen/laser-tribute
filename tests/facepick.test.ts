import { describe, expect, it } from 'vitest';
import { hireFace, originalPick } from '../src/art/facepick';
import type { FaceName } from '../src/art/facemix';
import { RECRUIT_SURNAMES } from '../src/core/world/names';

const own = (n: FaceName) => ({ head: n, eyes: n, mouth: n, clothes: n });
const ODD_NAMES = ['RECRUIT', 'Alvarez 2', 'alvarez', 'constructor', '__proto__', 'toString', ''];

describe('originalPick', () => {
  it('gives the originals their fixed faces', () => {
    expect(originalPick('Alvarez')).toEqual({ head: 'veteran', eyes: 'veteran', mouth: 'veteran', clothes: 'woman' });
    expect(originalPick('Brandt')).toEqual({ head: 'man', eyes: 'man', mouth: 'veteran', clothes: 'man' });
    expect(originalPick('Chen')).toEqual(own('chen'));
    expect(originalPick('Dubois')).toEqual(own('dubois'));
  });

  it('knows nobody else', () => {
    for (const n of [...RECRUIT_SURNAMES, ...ODD_NAMES]) expect(originalPick(n), n).toBeUndefined();
  });
});

describe('hireFace', () => {
  it('gives every name a face in range, the same every time', () => {
    for (const n of [...RECRUIT_SURNAMES, ...ODD_NAMES]) {
      const face = hireFace(n, 48);
      expect(Number.isInteger(face) && face >= 0 && face < 48, n).toBe(true);
      expect(hireFace(n, 48), n).toBe(face);
    }
  });

  it('uses all 48 faces on the recruit surnames, none on more than three', () => {
    const uses = new Map<number, number>();
    for (const n of RECRUIT_SURNAMES) uses.set(hireFace(n, 48), (uses.get(hireFace(n, 48)) ?? 0) + 1);
    expect(uses.size).toBe(48);
    expect(Math.max(...uses.values())).toBeLessThanOrEqual(3);
  });

  it('spreads other names evenly', () => {
    const counts = new Array<number>(48).fill(0);
    for (let i = 0; i < 48_000; i++) counts[hireFace(`Hire ${i}`, 48)]++;
    expect(Math.min(...counts)).toBeGreaterThan(850);
    expect(Math.max(...counts)).toBeLessThan(1150);
  });
});
