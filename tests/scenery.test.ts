import { describe, expect, it } from 'vitest';
import { FIRE_RGB, FITTINGS } from '../src/art/fittings';
import { INLAY_TILES } from '../src/art/inlays';
import { generateMission } from '../src/core/gen';
import { RECIPES } from '../src/core/gen/recipes';
import { createMission } from '../src/core/missions';
import type { GameState } from '../src/core/types';
import { drawLight } from '../src/render/lighting';
import { lampGrids, sceneryOf } from '../src/render/scenery';
import { computeVisible } from '../src/core/vision';
import { makeState } from './helpers';

const seen = (rows: string[]): GameState => {
  const s = makeState(rows);
  s.explored = s.explored.map((r) => r.map(() => true));
  return s;
};
const TWO_ROOMS = ['#############', '#.....#.....#', '#.....#.....#', '#.....+.....#', '#.....#.....#', '#.....#.....#', '#############'];

describe('rooms', () => {
  it('a door divides two rooms and belongs to neither', () => {
    const { rooms } = sceneryOf(seen(TWO_ROOMS));
    expect(rooms[3][6]).toBeNull();
    expect(rooms[1][1]!.size).toBe(25);
    expect(rooms[1][1]).not.toBe(rooms[1][7]);
  });

  it('a free-standing pillar does not divide a room', () => {
    const { rooms } = sceneryOf(seen(['#########', '#.......#', '#.......#', '#..##...#', '#..##...#', '#.......#', '#.......#', '#########']));
    expect(new Set(rooms.flat().filter((r) => r)).size).toBe(1);
  });

  it('stays as it was when a door is blown away', () => {
    const s = seen(TWO_ROOMS);
    const before = sceneryOf(s);
    const after = structuredClone(s);
    after.tiles[3][6] = { ...after.tiles[3][6], kind: 'floor', open: false };
    expect(sceneryOf(after)).toBe(before);
  });
});

describe('fittings and inlays of every map type', () => {
  RECIPES.forEach((_, type) => {
    it(`type ${type}`, () => {
      const s = createMission(generateMission(type, 1, type + 1, true), 1);
      s.explored = s.explored.map((r) => r.map(() => true));
      const { fittings, inlays, rooms } = sceneryOf(s);
      fittings.forEach((row, y) => row.forEach((f, x) => {
        if (f === null) return;
        expect(FITTINGS[s.theme][f]).toBeDefined();
        expect([s.tiles[y][x].kind, s.tiles[y + 1][x].kind]).toEqual(['wall', 'floor']);
      }));
      expect(inlays.length).toBeLessThanOrEqual(2);
      for (const i of inlays) {
        for (let k = 0; k < INLAY_TILES ** 2; k++) {
          const [x, y] = [i.x + (k % INLAY_TILES), i.y + Math.floor(k / INLAY_TILES)];
          expect(s.tiles[y][x].kind).toBe('floor');
          expect(rooms[y][x]).toBe(rooms[i.y][i.x]);
        }
      }
    });
  });
});

describe('lamp light', () => {
  it('does not pass a wall, nor a door the player remembers closed, and an unseen lamp does not shine', () => {
    const s = seen(TWO_ROOMS);
    sceneryOf(s).lamps.splice(0, 99, { x: 5, y: 3, rgb: '1,2,3' });
    const light = lampGrids(s).get('1,2,3')!;
    expect(light[3][4]).toBeGreaterThan(0);
    expect([light[2][7], light[3][7]]).toEqual([0, 0]);
    const open = structuredClone(s);
    open.doorMemory[3][6] = true;
    expect(lampGrids(open).get('1,2,3')![3][7]).toBeGreaterThan(0);
    const dark = structuredClone(s);
    dark.explored[3][5] = false;
    expect(lampGrids(dark).size).toBe(0);
  });
  it('firelight flickers, other lamps do not, and the brush is left at full strength', () => {
    for (const [rgb, flickers] of [[FIRE_RGB, true], ['1,2,3', false]] as const) {
      const s = seen(TWO_ROOMS);
      sceneryOf(s).lamps.splice(0, 99, { x: 5, y: 3, rgb });
      const strength = (now: number) => {
        const used = new Set<number>();
        const brush = { globalAlpha: 1, fillStyle: '', fillRect() { if (this.fillStyle.startsWith(`rgba(${rgb}`)) used.add(this.globalAlpha); } };
        drawLight(brush as unknown as CanvasRenderingContext2D, s, computeVisible(s, 'player'), now);
        expect(brush.globalAlpha).toBe(1);
        return [...used];
      };
      expect(strength(0)).toEqual([1]);
      expect(strength(250)[0] < 1).toBe(flickers);
    }
  });
});
