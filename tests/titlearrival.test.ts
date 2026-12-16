import { describe, expect, it } from 'vitest';
import { IMPACTS, PORTAL_SPOTS, arrivalActive, drawArrival } from '../src/screens/titleart';

/** Records the fill styles of the rectangles and how many times it was clipped. */
function draw(now: number, motion = true, visit = 0): { styles: string[]; clipped: number } {
  const out = { styles: [] as string[], clipped: 0 };
  const ctx = new Proxy({ fillStyle: '' } as Record<string, unknown>, {
    get: (target, key: string) => {
      if (key in target) return target[key];
      if (key === 'fillRect') return () => out.styles.push(target.fillStyle as string);
      return () => { if (key === 'clip') out.clipped++; };
    },
  });
  drawArrival(ctx as never, now, motion, visit);
  return out;
}

// a round is 18 s and starts 15 s before the clock does: the meteor leaves at 12 s and lands 1.4 s later
const FLYING = 12700;
const SMOKING = 15500;
const grey = (s: string): boolean => /^rgba\((\d+),/.test(s) && Number(s.slice(5).split(',')[0]) <= 180;

describe('the arrival on the title screen', () => {
  it('leaves smoke after the meteor lands', () => {
    expect(draw(FLYING).styles.some(grey)).toBe(false);
    expect(draw(SMOKING).styles.some(grey)).toBe(true);
    expect(arrivalActive(SMOKING)).toBe(true);
  });

  it('shows the smoke but no meteor without motion', () => {
    expect(draw(FLYING, false).styles).toEqual([]);
    expect(draw(SMOKING, false).styles.every(grey)).toBe(true);
  });

  it('comes down behind the mountain on some rounds and in front of it on others', () => {
    const clipped = new Set(Array.from({ length: 30 }, (_, v) => draw(SMOKING, true, v).clipped));
    expect([...clipped].sort()).toEqual([2, 3]); // the base for lights and fall, the mountain's ridge when behind it
  });

  it('keeps every place on the screen', () => {
    for (const p of [...PORTAL_SPOTS, ...IMPACTS]) {
      expect(p.x).toBeGreaterThanOrEqual(-10);
      expect(p.x).toBeLessThan(480);
      expect(p.y).toBeLessThan(289); // on the painting's ground or above
    }
  });
});
