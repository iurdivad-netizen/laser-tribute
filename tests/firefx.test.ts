import { describe, expect, it } from 'vitest';
import { FIRE_FX_DATA, fireFxDuration, fireFxFrame } from '../src/render/firefx';

describe('the baked pixelfx battle effects', () => {
  it('has every sheet, each a PNG with its point inside a frame', () => {
    expect(Object.keys(FIRE_FX_DATA).sort()).toEqual(
      ['burning_e', 'crit_e', 'flashbang_e', 'footstep_e', 'frag_e', 'hit_e', 'incendiary_e', 'lob_e', 'miss_e', 'muzzle_e', 'muzzle_n', 'muzzle_ne', 'muzzle_s', 'muzzle_se', 'smokepop_e', 'stab_e', 'stab_n', 'stab_ne', 'stab_s', 'stab_se'],
    );
    for (const [key, s] of Object.entries(FIRE_FX_DATA)) {
      expect(s.uri.startsWith('data:image/png;base64,'), key).toBe(true);
      expect(s.frames, key).toBeGreaterThan(0);
      expect(s.ax >= 0 && s.ax < s.w && s.ay >= 0 && s.ay < s.h, key).toBe(true);
    }
  });

  it('keeps every effect short, so it never holds the turn up (a shot impact starts about 100 ms in)', () => {
    for (const key of ['muzzle_e', 'muzzle_n', 'muzzle_ne', 'muzzle_s', 'muzzle_se', 'hit_e', 'miss_e', 'crit_e'] as const) {
      expect(fireFxDuration(key), key).toBeLessThanOrEqual(300);
    }
    for (const key of ['frag_e', 'incendiary_e', 'flashbang_e', 'smokepop_e', 'footstep_e'] as const) expect(fireFxDuration(key), key).toBeLessThanOrEqual(750);
    for (const key of ['stab_e', 'stab_n', 'stab_ne', 'stab_s', 'stab_se'] as const) expect(fireFxDuration(key), key).toBeLessThanOrEqual(500);
  });

  it('loops the burning tile and stops a blast on its last frame', () => {
    const last = FIRE_FX_DATA.frag_e.frames - 1;
    expect(fireFxFrame('frag_e', 99_999)).toBe(last);
    const loop = FIRE_FX_DATA.burning_e;
    expect(fireFxFrame('burning_e', loop.frames * loop.ms + 1, true)).toBe(0);
    expect(fireFxFrame('burning_e', -50, true)).toBe(0);
  });

  it('stays small enough to ship', () => {
    const chars = Object.values(FIRE_FX_DATA).reduce((n, s) => n + s.uri.length, 0);
    expect(chars).toBeLessThan(500_000);
  });
});
