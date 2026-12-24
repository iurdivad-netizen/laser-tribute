import { describe, expect, it } from 'vitest';
import { Atlas, type CanvasLike } from '../src/art/atlas';
import type { Figure } from '../src/art/figure';
import { POOL_COLOUR, corpseLook, corpsePose, spreadingPool } from '../src/art/corpse';
import { createUiState } from '../src/input/uiState';
import { Effects } from '../src/render/effects';
import { drawGame } from '../src/render/renderer';
import { corridorRows, makeState } from './helpers';

const FLOOR = '#34353a';

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** A dead enemy in a corridor, `before` floor tiles to its west and `after` to its east. */
function dead(before: number, after: number, id = 'e1') {
  const s = makeState(corridorRows('.'.repeat(before) + 'E' + '.'.repeat(after)));
  const u = s.units[0];
  u.id = id;
  u.alive = false;
  s.explored = s.explored.map((row) => row.map(() => true));
  return { s, u };
}

describe('the lying poses', () => {
  it('are five each way: 32x16 with the head to a side, 16x32 with it up, and one curled up on 16x16', () => {
    const names = new Set<string>();
    const looks = new Set<string>();
    for (const side of ['squad', 'enemy'] as const) for (const head of ['left', 'right', 'up'] as const) for (let i = 0; i < 5; i++) {
      const p = corpsePose(side, i, head);
      expect([p.width, p.height]).toEqual(head === 'up' ? [16, 32] : [32, 16]);
      expect(corpsePose(side, i, head)).toBe(p);
      names.add(p.name);
      looks.add(p.pixels.join());
    }
    expect([names.size, looks.size]).toEqual([30, 30]);
    expect([corpsePose('squad', 0, 'curled').width, corpsePose('squad', 0, 'curled').height]).toEqual([16, 16]);
  });

  it('lie in a pool that stands out from the floor, and that spreads as the soldier falls', () => {
    const body = corpsePose('squad', 0, 'left');
    const wet = (f: Figure) => f.pixels.filter((p) => p === POOL_COLOUR.base || p === POOL_COLOUR.light).length;
    expect(wet(body)).toBeGreaterThan(20);
    expect(contrast(POOL_COLOUR.base, FLOOR)).toBeGreaterThanOrEqual(1.8);
    const grown = [0, 0.3, 0.6, 0.99].map((part) => wet(spreadingPool(body, 0, part)));
    expect(grown[0]).toBe(0);
    for (let i = 1; i < 4; i++) expect(grown[i]).toBeGreaterThan(grown[i - 1]);
  });
});

describe('corpseLook', () => {
  it('is the same every time for a unit, and different units get different poses', () => {
    const { s, u } = dead(4, 4);
    expect(corpseLook(s, u)).toEqual(corpseLook(s, u));
    const names = new Set<string>();
    for (let i = 0; i < 60; i++) names.add(corpseLook(s, { ...u, id: `e${i}` }).image.name);
    expect(names.size).toBeGreaterThanOrEqual(8);
  });

  it('lies over a free neighbour: the west one (the picture starts there) or the east one', () => {
    const sides = new Set<number>();
    const { s, u } = dead(4, 4);
    for (let i = 0; i < 40; i++) {
      const look = corpseLook(s, { ...u, id: `e${i}` });
      expect(look.image.width).toBe(32);
      sides.add(look.dx);
    }
    expect([...sides].sort()).toEqual([-1, 0]);
  });

  it('turns to the other side when the preferred one is a wall', () => {
    for (let i = 0; i < 20; i++) {
      expect(corpseLook(dead(0, 4, `e${i}`).s, dead(0, 4, `e${i}`).u).dx).toBe(0);
      expect(corpseLook(dead(4, 0, `e${i}`).s, dead(4, 0, `e${i}`).u).dx).toBe(-1);
    }
  });

  it('curls up between walls, and beside a door or an item', () => {
    const one = dead(0, 0);
    expect(corpseLook(one.s, one.u)).toMatchObject({ head: 'curled', dx: 0, dy: 0, image: { width: 16, height: 16 } });
    const door = dead(0, 2);
    door.s.tiles[1][door.u.pos.x + 1].kind = 'door';
    expect(corpseLook(door.s, door.u).head).toBe('curled');
    const east = dead(0, 2);
    east.s.items.push({ id: 'i1', pos: { x: east.u.pos.x + 1, y: 1 }, kind: 'rifle' });
    expect(corpseLook(east.s, east.u).head).toBe('curled');
  });

  it('lies along a corridor that runs up and down', () => {
    for (const [y, dy] of [[1, 0], [3, -1]] as const) {
      const { s, u } = dead(0, 0);
      s.tiles = Array.from({ length: 5 }, (_, r) => s.tiles[1].map((_t, x) => ({ kind: x === u.pos.x && r > 0 && r < 4 ? 'floor' : 'wall', open: false }) as (typeof s.tiles)[0][0]));
      s.explored = s.tiles.map((row) => row.map(() => true));
      s.height = 5;
      u.pos.y = y;
      expect(corpseLook(s, u)).toMatchObject({ head: 'up', dx: 0, dy, image: { width: 16, height: 32 } });
    }
  });

  it('does not lie over another corpse', () => {
    for (let i = 0; i < 20; i++) {
      const { s, u } = dead(4, 4, `e${i}`);
      s.units.push({ ...u, id: 'other', pos: { x: u.pos.x + 1, y: 1 } }); // dead too
      s.units.push({ ...u, id: 'other2', pos: { x: u.pos.x - 1, y: 1 } });
      expect(corpseLook(s, u).head).toBe('curled');
      s.units.pop();
      expect(corpseLook(s, u).dx).toBe(-1);
    }
  });

  it('only lies over a tile the player has explored, so the shape never gives away the unexplored map', () => {
    for (let i = 0; i < 20; i++) {
      const { s, u } = dead(4, 4, `e${i}`);
      s.explored[1][u.pos.x + 1] = false;
      expect(corpseLook(s, u).dx).toBe(-1);
      s.explored[1][u.pos.x - 1] = false;
      expect(corpseLook(s, u).head).toBe('curled');
    }
  });

  it('gives the squad its own colours', () => {
    const { s, u } = dead(4, 4);
    u.side = 'player';
    expect(corpseLook(s, u).image.name).toMatch(/^corpse_squad_\d+_/);
  });
});

class FakeCanvas implements CanvasLike {
  constructor(public width: number, public height: number) {}
  getContext() { return { fillStyle: '', fillRect() {} }; }
}
const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }) as unknown as CanvasRenderingContext2D;

function drawCorpses(s: ReturnType<typeof makeState>) {
  const atlas = new Atlas((w, h) => new FakeCanvas(w, h));
  const drawn: { name: string; x: number; y: number }[] = [];
  const real = atlas.drawImage.bind(atlas);
  atlas.drawImage = (c, fig, x, y, opts = {}) => {
    if (/^(corpse|item)_/.test(fig.name)) drawn.push({ name: fig.name, x, y });
    return real(c, fig, x, y, opts);
  };
  drawGame(ctx, s, createUiState('p1'), new Effects(), 0, atlas);
  return drawn;
}

describe('drawing a lying corpse', () => {
  function seen(id: string) {
    const s = makeState(corridorRows('P' + '.'.repeat(18)));
    const u = { ...s.units[0], id, side: 'enemy' as const, alive: false, pos: { x: 6, y: 1 } };
    s.units.push(u);
    s.explored = s.explored.map((row) => row.map(() => true));
    return { s, u };
  }

  it('draws the body over its two tiles', () => {
    const { s, u } = seen('e1');
    const look = corpseLook(s, u);
    expect(drawCorpses(s)).toEqual([{ name: look.image.name, x: (u.pos.x + look.dx) * 16, y: 16 }]);
  });

  it('draws the weapon he leaves on top of him', () => {
    const { s, u } = seen('e1');
    s.items.push({ id: 'i9', pos: { ...u.pos }, kind: 'rifle' });
    const names = drawCorpses(s).map((d) => d.name);
    expect(names[names.length - 1]).toBe('item_rifle');
    expect(names[names.length - 2]).toMatch(/^corpse_enemy_(left|right)/);
  });

  it('never draws over a tile the player has not explored', () => {
    for (let i = 0; i < 12; i++) {
      const { s, u } = seen(`e${i}`);
      s.explored[1][u.pos.x + 1] = false;
      expect(drawCorpses(s).map((d) => d.x / 16)).toEqual([u.pos.x - 1]);
    }
  });
});
