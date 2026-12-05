import { describe, expect, it } from 'vitest';
import { FIRE_FX_DATA, fireFxDuration } from '../src/render/firefx';

describe('the baked pixelfx firing effects', () => {
  it('has every sheet, each a PNG with its point inside a frame', () => {
    expect(Object.keys(FIRE_FX_DATA).sort()).toEqual(
      ['crit_e', 'hit_e', 'miss_e', 'muzzle_e', 'muzzle_n', 'muzzle_ne', 'muzzle_s', 'muzzle_se'],
    );
    for (const [key, s] of Object.entries(FIRE_FX_DATA)) {
      expect(s.uri.startsWith('data:image/png;base64,'), key).toBe(true);
      expect(s.frames, key).toBeGreaterThan(0);
      expect(s.ax >= 0 && s.ax < s.w && s.ay >= 0 && s.ay < s.h, key).toBe(true);
    }
  });

  it('keeps every effect short, so a shot never holds the turn up (an impact starts about 100 ms in)', () => {
    for (const key of Object.keys(FIRE_FX_DATA) as (keyof typeof FIRE_FX_DATA)[]) expect(fireFxDuration(key), key).toBeLessThanOrEqual(300);
  });

  it('stays small enough to ship', () => {
    const chars = Object.values(FIRE_FX_DATA).reduce((n, s) => n + s.uri.length, 0);
    expect(chars).toBeLessThan(400_000);
  });
});
