import { FIRE_RGB, FITTINGS } from '../art/fittings';
import { INLAY_TILES } from '../art/inlays';
import { cellHash, propFor } from '../art/theme';
import type { GameState, Tile } from '../core/types';

/** A room: a stretch of floor between walls, doors and narrow gaps. */
export interface Room { id: number; x0: number; y0: number; x1: number; y1: number; size: number }
/** A light that belongs to the map: the tile it stands over and its colour. */
export interface Lamp { x: number; y: number; rgb: string }
export interface Scenery {
  /** The room of each tile, or null for a wall, a door or a gap in a wall. */
  rooms: (Room | null)[][];
  /** The fitting on the front of each wall tile: an index into `FITTINGS` of the theme. */
  fittings: (number | null)[][];
  lamps: Lamp[];
  /** The top left tiles of the inlays in the floor, at most two. */
  inlays: { x: number; y: number }[];
}

/** Props that shine. */
const PROP_LIGHTS: Record<string, string> = {
  prop_brazier: FIRE_RGB, prop_crystals: '90,190,255', prop_mushrooms: '180,130,255', prop_console: '90,230,160',
};
/** The widest gap between two walls that still counts as a way from one room to the next. */
const GAP = 3;
/** The most tiles of a wall that stands free inside a room. */
const STALL = 14;
/** The fewest tiles of a room with an inlay in its floor. */
const INLAY_ROOM = 35;

const tall = (t: Tile | undefined): boolean => !t || (t.kind === 'wall' && !t.low);

function find(s: GameState): Scenery {
  const at = (x: number, y: number): Tile | undefined => s.tiles[y]?.[x];
  // a pillar or a stall stands in a room and does not divide it: walls that hang together with the edge of the map do
  const divides = s.tiles.map((row) => row.map(() => false));
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      if (divides[y][x] || !tall(at(x, y))) continue;
      const piece = new Set([y * s.width + x]);
      for (const p of piece) {
        const [px, py] = [p % s.width, Math.floor(p / s.width)];
        for (const [nx, ny] of [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]]) {
          const t = at(nx, ny);
          if (t && (tall(t) || t.kind === 'door')) piece.add(ny * s.width + nx);
        }
      }
      if (piece.size > STALL) for (const p of piece) divides[Math.floor(p / s.width)][p % s.width] = true;
    }
  }
  const wall = (x: number, y: number): boolean => divides[y]?.[x] ?? true;
  const run = (x: number, y: number, dx: number, dy: number): number => {
    if (wall(x, y)) return 0;
    let n = 1;
    for (const d of [1, -1]) for (let k = d; n <= GAP && !wall(x + dx * k, y + dy * k); k += d) n++;
    return n;
  };
  const gap = (x: number, y: number): boolean =>
    (run(x, y, 0, 1) <= GAP && run(x - 1, y, 0, 1) > GAP && run(x + 1, y, 0, 1) > GAP) ||
    (run(x, y, 1, 0) <= GAP && run(x, y - 1, 1, 0) > GAP && run(x, y + 1, 1, 0) > GAP);
  const inRoom = s.tiles.map((row, y) => row.map((t, x) => !wall(x, y) && t.kind !== 'door' && !gap(x, y)));
  const rooms: (Room | null)[][] = s.tiles.map((row) => row.map(() => null));
  let next = 0;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      if (!inRoom[y][x] || rooms[y][x]) continue;
      const room: Room = { id: next++, x0: x, y0: y, x1: x, y1: y, size: 0 };
      const todo = [[x, y]];
      rooms[y][x] = room;
      while (todo.length) {
        const [cx, cy] = todo.pop()!;
        room.size++;
        room.x0 = Math.min(room.x0, cx); room.x1 = Math.max(room.x1, cx);
        room.y0 = Math.min(room.y0, cy); room.y1 = Math.max(room.y1, cy);
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (inRoom[ny]?.[nx] && !rooms[ny][nx]) { rooms[ny][nx] = room; todo.push([nx, ny]); }
        }
      }
    }
  }

  const lamps: Lamp[] = [];
  const kinds = FITTINGS[s.theme];
  // a front with wall on both sides of it takes a fitting now and then, never two side by side; a lamp every sixth tile or so
  const front = (x: number, y: number): boolean => at(x, y)?.kind === 'wall' && !at(x, y)!.low && at(x, y + 1)?.kind === 'floor';
  const fittings = s.tiles.map((row, y) => {
    let since = 9;
    return row.map((_, x) => {
      since++;
      if (!front(x, y) || !tall(at(x - 1, y)) || !tall(at(x + 1, y)) || since < 2) return null;
      const h = cellHash(x + 31, y + 17) >>> 6;
      const lit = (x + y * 3) % 6 === 2;
      if (!lit && h % 100 >= 30) return null;
      since = 0;
      const i = lit ? 0 : 1 + (h >>> 7) % (kinds.length - 1);
      const rgb = kinds[i].light;
      if (rgb) lamps.push({ x, y: y + 1, rgb });
      return i;
    });
  });
  s.tiles.forEach((row, y) => row.forEach((t, x) => {
    if (t.kind !== 'wall' || !t.low) return;
    const rgb = PROP_LIGHTS[propFor(s.theme, t.prop ?? 0, x, y, rooms[y][x]?.id ?? null).name];
    if (rgb) lamps.push({ x, y, rgb });
  }));

  // the two biggest rooms with space for one get an inlay, on the clear spot nearest the middle
  const inlays: { x: number; y: number }[] = [];
  const clear = (room: Room, x0: number, y0: number): boolean => {
    for (let y = y0 - 1; y <= y0 + INLAY_TILES; y++) {
      for (let x = x0 - 1; x <= x0 + INLAY_TILES; x++) {
        const rim = x < x0 || y < y0 || x === x0 + INLAY_TILES || y === y0 + INLAY_TILES;
        if (tall(at(x, y)) || (!rim && (rooms[y][x] !== room || at(x, y)!.kind !== 'floor'))) return false;
      }
    }
    return true;
  };
  const big = [...new Set(rooms.flat())].filter((r): r is Room => r !== null && r.size >= INLAY_ROOM).sort((a, b) => b.size - a.size);
  for (const room of big) {
    if (inlays.length === 2) break;
    const [mx, my] = [(room.x0 + room.x1 - INLAY_TILES + 1) / 2, (room.y0 + room.y1 - INLAY_TILES + 1) / 2];
    let best: { x: number; y: number; d: number } | null = null;
    for (let y = room.y0; y <= room.y1; y++) {
      for (let x = room.x0; x <= room.x1; x++) {
        const d = Math.hypot(x - mx, y - my);
        if ((!best || d < best.d) && clear(room, x, y)) best = { x, y, d };
      }
    }
    if (best) inlays.push({ x: best.x, y: best.y });
  }
  return { rooms, fittings, lamps, inlays };
}

const found = new WeakMap<GameState, Scenery>();
let last: { walls: string; scenery: Scenery } | null = null;

/**
 * The rooms, wall fittings and lamps of a map. Doors divide rooms, so blowing one away would change them: the first look at
 * a map is kept for as long as its walls and props stay the same.
 */
export function sceneryOf(s: GameState): Scenery {
  let scenery = found.get(s);
  if (!scenery) {
    const walls = s.theme + s.tiles.map((row) => row.map((t) => (t.kind !== 'wall' ? '.' : t.low ? t.prop ?? 0 : '#')).join('')).join('/');
    if (last?.walls !== walls) last = { walls, scenery: find(s) };
    found.set(s, (scenery = last.scenery));
  }
  return scenery;
}

/** How far a lamp shines, in tiles, and how strongly on the tile it stands over. */
export const LAMP_REACH = 3.5;
export const LAMP_PEAK = 0.34;

const glows = new WeakMap<GameState, Map<string, number[][]>>();

/** The light of the map's own lamps, one grid of strengths per colour. It stops at walls and closed doors. */
export function lampGrids(s: GameState): Map<string, number[][]> {
  let grids = glows.get(s);
  if (grids) return grids;
  grids = new Map();
  for (const lamp of sceneryOf(s).lamps) {
    if (!s.explored[lamp.y][lamp.x]) continue;
    let grid = grids.get(lamp.rgb);
    if (!grid) grids.set(lamp.rgb, (grid = s.tiles.map((row) => row.map(() => 0))));
    const seen = new Set<number>([lamp.y * s.width + lamp.x]);
    let ring = [[lamp.x, lamp.y]];
    while (ring.length) {
      const next: number[][] = [];
      for (const [x, y] of ring) {
        const t = 1 - Math.hypot(x - lamp.x, y - lamp.y) / LAMP_REACH;
        if (t <= 0) continue;
        grid[y][x] = Math.min(LAMP_PEAK, grid[y][x] + LAMP_PEAK * t * t);
        const tile = s.tiles[y][x];
        if (tall(tile) || (tile.kind === 'door' && !s.doorMemory[y][x])) continue; // the wall itself is lit, not what is behind it
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const key = (y + dy) * s.width + x + dx;
          if (s.tiles[y + dy]?.[x + dx] && !seen.has(key)) { seen.add(key); next.push([x + dx, y + dy]); }
        }
      }
      ring = next;
    }
  }
  glows.set(s, grids);
  return grids;
}
