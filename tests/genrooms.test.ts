import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LENGTH, VARIATIONS, generateMission } from '../src/core/gen';
import { distances, isSolid, toRows, type Grid } from '../src/core/gen/grid';
import { RECIPES } from '../src/core/gen/recipes';
import { SETS, SHAPES, draw, furnish } from '../src/core/gen/rooms';

const PLANS = { ...SHAPES, ...SETS };
const box = (w: number, h: number): Grid => Array.from({ length: h + 2 }, (_, y) => Array.from({ length: w + 2 }, (_, x) => (x === 0 || y === 0 || x === w + 1 || y === h + 1 ? '#' : '.')));
const none = (g: Grid): boolean[][] => g.map((row) => row.map(() => false));
const inside = (w: number, h: number) => ({ x0: 1, y0: 1, x1: w, y1: h });

/** Floor that cannot be walked to from the first floor tile. */
function cutOff(g: Grid): number {
  const y = g.findIndex((row) => row.some((c) => !isSolid(c)));
  const d = distances(g, { x: g[y].findIndex((c) => !isSolid(c)), y }, (c) => !isSolid(c));
  return g.flat().filter((c, i) => !isSolid(c) && d[Math.floor(i / g[0].length)][i % g[0].length] < 0).length;
}

describe('room plans', () => {
  it('stay inside the room and never shut floor off, at every room size and either way round', () => {
    for (const [name, plan] of Object.entries(PLANS)) {
      for (let w = 2; w <= 20; w++) for (let h = 2; h <= 12; h++) for (const seed of [0, 1, 2, 3]) {
        const g = box(w, h);
        draw(g, inside(w, h), plan, seed, none(g));
        expect(g[0].every((c) => c === '#') && g.at(-1)!.every((c) => c === '#') && g.every((r) => r.length === w + 2 && r[0] === '#' && r.at(-1) === '#'), `${name} ${w}x${h}`).toBe(true);
        expect(cutOff(g), `${name} ${w}x${h}\n${toRows(g).join('\n')}`).toBe(0);
      }
    }
  });

  it('each fit an ordinary room', () => {
    for (const [name, plan] of Object.entries(PLANS)) {
      const g = box(11, 8);
      expect(draw(g, inside(11, 8), plan, 5, none(g)), name).toBe(true);
    }
  });

  it('leave the tiles alone that must stay clear, and do nothing when too little fits', () => {
    const g = box(11, 8);
    const keep = none(g);
    keep[4][4] = true;
    draw(g, inside(11, 8), SETS.store, 0, keep);
    expect(g[4][4]).toBe('.');
    const full = box(11, 8);
    expect(draw(full, inside(11, 8), SETS.store, 0, full.map((r) => r.map(() => true)))).toBe(false);
    expect(full).toEqual(box(11, 8));
  });
});

describe('furnished maps', () => {
  it('keep the way through a door clear', () => {
    const g = box(19, 8);
    for (let y = 1; y <= 8; y++) g[y][10] = '#';
    g[4][10] = '+';
    const rooms = [{ x0: 1, y0: 1, x1: 9, y1: 8 }, { x0: 11, y0: 1, x1: 19, y1: 8 }];
    for (let salt = 0; salt < 60; salt++) {
      const m = g.map((r) => [...r]);
      furnish(m, RECIPES[salt % RECIPES.length], rooms, null, salt);
      expect([m[4][9], m[4][10], m[4][11]], `${salt}`).toEqual(['.', '+', '.']);
      expect(cutOff(m)).toBe(0);
    }
  });

  it('furnish the same room differently from one seed to the next', () => {
    const room = (salt: number): string => {
      const g = box(18, 12);
      furnish(g, RECIPES[8], [inside(18, 12)], null, salt);
      return toRows(g).join('/');
    };
    expect(new Set(Array.from({ length: 12 }, (_, i) => room(i + 1))).size).toBeGreaterThanOrEqual(5);
  });

  it('are not empty boxes: every story map has more in it than the same map without furniture', () => {
    const solids = (rows: string[]): number => rows.slice(1, -1).join('').match(/[xy]/g)?.length ?? 0;
    let more = 0;
    for (let t = 0; t < CAMPAIGN_LENGTH; t++) for (let v = 0; v < VARIATIONS; v++) if (solids(generateMission(t, v, t + 1, true).rows) > solids(generateMission(t, v).rows)) more++;
    expect(more).toBeGreaterThanOrEqual(35);
  });
});
