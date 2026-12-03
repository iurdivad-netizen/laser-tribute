import { describe, expect, it } from 'vitest';
import { parseSprite } from '../src/art/sprite';
import { SPRITE_NAMES, SPRITE_ROWS } from '../src/art/sprites';

const opaque = (name: (typeof SPRITE_NAMES)[number]) => SPRITE_ROWS[name].join('').replace(/\./g, '').length;
const OUTLINED = ['slash_0', 'slash_1', 'splash'] as const;
const LIGHT = ['flash_0', 'flash_1', 'spark', 'boom_0', 'boom_1', 'boom_2', 'boom_3', 'boom_4', 'bang', 'puff'] as const;
const BIG = ['boom_0', 'boom_1', 'boom_2', 'boom_3', 'boom_4', 'bang', 'puff'] as const;
const at = (name: (typeof SPRITE_NAMES)[number], x: number, y: number) => SPRITE_ROWS[name][y][x];

describe('the effect sprites', () => {
  it('are exactly the sixteen sprites, 16x16 or (explosions, bang and puff) 48x48, with palette letters only', () => {
    expect([...SPRITE_NAMES]).toEqual([
      'flash_0', 'flash_1', 'spark', 'slash_0', 'slash_1', 'splash',
      'boom_0', 'boom_1', 'boom_2', 'boom_3', 'boom_4', 'smoke', 'fire_0', 'fire_1', 'bang', 'puff',
    ]);
    expect(Object.keys(SPRITE_ROWS).sort()).toEqual([...SPRITE_NAMES].sort());
    for (const name of SPRITE_NAMES) {
      const s = parseSprite(name, SPRITE_ROWS[name]);
      const size = (BIG as readonly string[]).includes(name) ? 48 : 16;
      expect([s.width, s.height], name).toEqual([size, size]);
      expect(s.pixels.some((p) => p !== null), name).toBe(true);
    }
  });

  it('keeps the dark outline on the slash and the blood', () => {
    for (const name of OUTLINED) {
      const rows = SPRITE_ROWS[name];
      rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.') return;
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (rows[y + dy]?.[x + dx] ?? '.') === '.');
        if (open) expect(ch, `${name} at ${x},${y}`).toBe('k');
      }));
    }
  });

  it('draws light (flashes, sparks, fire, bang, smoke burst) with no black outline', () => {
    for (const name of LIGHT) expect(SPRITE_ROWS[name].join(''), name).not.toMatch(/k/);
  });

  it('keeps the big flash bigger than the small one, and the slash longer on its second frame', () => {
    expect(opaque('flash_0')).toBeGreaterThan(opaque('flash_1'));
    expect(opaque('slash_1')).toBeGreaterThan(opaque('slash_0'));
  });

  it('gives the flash and the fireball a ragged edge, not a circle', () => {
    for (const name of ['flash_0', 'boom_1', 'boom_2'] as const) {
      const rows = SPRITE_ROWS[name];
      expect(rows.map((r) => [...r].reverse().join('')), name).not.toEqual(rows);
      expect([...rows].reverse(), name).not.toEqual(rows);
    }
  });

  it('grows a white-hot fireball, then turns to dark smoke that rises', () => {
    expect(opaque('boom_0')).toBeLessThan(opaque('boom_1'));
    expect('fy').toContain(at('boom_1', 24, 24));
    expect(SPRITE_ROWS.boom_4.join('')).not.toMatch(/[fy]/);
    expect(SPRITE_ROWS.boom_4.join('')).toMatch(/[vwK]/);
    const top = (name: (typeof SPRITE_NAMES)[number]) => SPRITE_ROWS[name].findIndex((r) => /[^.]/.test(r));
    expect(top('boom_4')).toBeLessThan(top('boom_1'));
  });

  it('throws debris beyond the fireball', () => {
    const rows = SPRITE_ROWS.boom_1;
    const far = rows.flatMap((r, y) => [...r].filter((ch, x) => ch !== '.' && Math.hypot(x - 23.5, y - 23.5) > 19)).length;
    expect(far).toBeGreaterThan(3);
  });

  it('draws the spark hot and the blood dark red', () => {
    expect(SPRITE_ROWS.spark.join('')).toMatch(/[yo]/);
    expect(SPRITE_ROWS.splash.join('')).toMatch(/u/);
    expect(SPRITE_ROWS.splash.join('')).not.toMatch(/[BCN]/);
  });
});
