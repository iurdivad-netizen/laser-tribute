import type { Pos } from '../types';
import { distances, isSolid, type Grid } from './grid';
import { hash } from './hash';
import type { Recipe } from './recipes';

/** A stretch of floor to furnish; both corners are floor. */
export interface Area { x0: number; y0: number; x1: number; y1: number }
/** One tile of a plan: `u` runs along the longer side of the area, `v` across it. */
type Mark = readonly [u: number, v: number, ch: '#' | 'x' | 'y'];
/** What to put in an area of `U` by `V` tiles, `U` the longer side; `h` picks among its versions. Empty when it does not fit. */
type Plan = (U: number, V: number, h: number) => Mark[];

const range = (from: number, to: number, step = 1): number[] => {
  const out: number[] = [];
  for (let i = from; i <= to; i += step) out.push(i);
  return out;
};
/** Places `step` apart between `from` and `to`, with the same space left at both ends. */
const even = (from: number, to: number, step: number): number[] => (to < from ? [] : range(from + (((to - from) % step) >> 1), to, step));

/** The outline of a room: walls that fill in part of its floor. */
export const SHAPES = {
  /** Corners cut off at a slant. */
  cut: (U, V) => {
    const n = V >= 9 ? 3 : V >= 6 ? 2 : V >= 5 ? 1 : 0;
    return range(0, n - 1).flatMap((u) => range(0, n - 1 - u).flatMap((v) => [[u, v, '#'], [U - 1 - u, v, '#'], [u, V - 1 - v, '#'], [U - 1 - u, V - 1 - v, '#']] as Mark[]));
  },
  /** One corner built up, so the room is an L. */
  ell: (U, V, h) => {
    if (U < 7 || V < 5) return [];
    const [w, d] = [Math.floor(U / 3), Math.floor(V / 3) + 1];
    return range(0, w - 1).flatMap((u) => range(0, d - 1).map((v): Mark => [h & 1 ? u : U - 1 - u, h & 2 ? v : V - 1 - v, '#']));
  },
  /** Piers along the two long walls, with bays between them. */
  piers: (U, V) => (V < 5 || U < 7 ? [] : even(1, U - 2, 4).flatMap((u): Mark[] => [[u, 0, '#'], [u, V - 1, '#']])),
  /** Rock that bulges into the room, most of all in the corners. */
  rough: (U, V, h) => range(0, U - 1).flatMap((u) => range(0, V - 1).flatMap((v): Mark[] => {
    const [du, dv] = [Math.min(u, U - 1 - u), Math.min(v, V - 1 - v)];
    const bulge = (hash(h, u >> 1, v >> 1) % 100) / 100; // two tiles at a time: lumps, not teeth
    const reach = V >= 8 ? 2.6 : V >= 5 ? 1.7 : 0.9;
    return Math.min(du, dv) + Math.min(du + dv, 4) * 0.35 < reach * bulge ? [[u, v, '#']] : [];
  })),
} satisfies Record<string, Plan>;
export type Shape = keyof typeof SHAPES;

/** The furniture of a room: each set gives it one purpose. */
export const SETS = {
  /** Rows of shelves with aisles between them. */
  store: (U, V) => (U < 5 || V < 3 ? [] : even(1, V - 2, 3).flatMap((v, i) => range(1, U - 2).filter((u) => U < 9 || u !== U >> 1).map((u): Mark => [u, v, i % 2 ? 'y' : 'x']))),
  /** Beds with their heads to the long walls. */
  bunks: (U, V) => (U < 5 || V < 4 ? [] : even(1, U - 2, 2).flatMap((u): Mark[] => [[u, 0, 'x'], [u, V - 1, 'x']])),
  /** Long tables down the middle. */
  mess: (U, V) => (U < 6 || V < 5 ? [] : even(2, V - 3, 3).flatMap((v) => range(1, U - 2).filter((u) => u % 4 !== 0).map((u): Mark => [u, v, 'y']))),
  /** A pile in two opposite corners. */
  piles: (U, V, h) => (U < 4 || V < 4 ? [] : ([[0, 0], [1, 0], [0, 1], [2, 0], [1, 1]] as const).slice(0, V < 6 ? 3 : 5).flatMap(([a, b], i): Mark[] => {
    const ch = i % 3 === 1 ? 'y' : 'x';
    return h & 1 ? [[a, b, ch], [U - 1 - a, V - 1 - b, ch]] : [[U - 1 - a, b, ch], [a, V - 1 - b, ch]];
  })),
  /** Four low corners of cover that face outward from the middle. */
  redoubt: (U, V) => {
    if (U < 7 || V < 6) return [];
    const [a, b] = [U >= 12 ? U >> 2 : 1, V >= 9 ? 2 : 1];
    return ([[a, b], [a + 1, b], [a, b + 1]] as const).flatMap(([u, v]): Mark[] => [[u, v, 'x'], [U - 1 - u, v, 'x'], [u, V - 1 - v, 'x'], [U - 1 - u, V - 1 - v, 'x']]);
  },
  /** Two rows of pillars and something to look at between them, at both ends. */
  hall: (U, V) => {
    if (U < 7 || V < 5) return [];
    const b = V >= 9 ? 2 : 1;
    return [...even(1, U - 2, 3).flatMap((u): Mark[] => [[u, b, '#'], [u, V - 1 - b, '#']]), [0, V >> 1, 'y'], [U - 1, V >> 1, 'y']];
  },
  /** A line of machines, with switchgear along one wall. */
  works: (U, V, h) => (U < 6 || V < 5 ? [] : [
    ...range(1, U - 2).filter((u) => u % 4 !== 0).map((u): Mark => [u, V >> 1, 'x']),
    ...even(1, U - 2, 3).map((u): Mark => [u, h & 1 ? 0 : V - 1, 'y']),
  ]),
  /** A table in the middle, and desks along the far wall that face it. */
  command: (U, V, h) => {
    if (U < 6 || V < 5) return [];
    const far = h & 1 ? 0 : U - 1;
    return [...[-1, 0].flatMap((d): Mark[] => [[(U >> 1) + d, V >> 1, 'x']]), ...range(1, V - 2).filter((v) => v !== V >> 1).map((v): Mark => [far, v, 'y'])];
  },
  /** A few lumps against the walls. Every other column stays clear, so they cannot shut a tile in. */
  lode: (U, V, h) => (U < 4 || V < 4 ? [] : range(0, U - 1, 2).flatMap((u) => [0, 1, V - 2, V - 1].flatMap((v): Mark[] => {
    const n = hash(h, u, v) % 100;
    return n < (v === 0 || v === V - 1 ? 60 : 28) ? [[u, v, n % 2 ? 'x' : 'y']] : [];
  }))),
} satisfies Record<string, Plan>;
export type RoomSet = keyof typeof SETS;

/** Every floor tile can still be walked to. */
function whole(g: Grid): boolean {
  let from: Pos | null = null;
  g.forEach((row, y) => row.forEach((c, x) => { if (!from && !isSolid(c)) from = { x, y }; }));
  if (!from) return false;
  const d = distances(g, from, (c) => !isSolid(c));
  return g.every((row, y) => row.every((c, x) => isSolid(c) || d[y][x] >= 0));
}

/** The share of a set that has to find its place; with less, the room would look like a mistake. */
const MOST = 0.7;

/** Draws a plan into an area, off the `keep` tiles. Does nothing and returns false when too little fits or it shuts floor off. */
export function draw(g: Grid, a: Area, plan: Plan, h: number, keep: boolean[][], most = MOST): boolean {
  const [w, d] = [a.x1 - a.x0 + 1, a.y1 - a.y0 + 1];
  const wide = w >= d;
  const marks = wide ? plan(w, d, h) : plan(d, w, h);
  const put = marks.map(([u, v, ch]) => ({ x: a.x0 + (wide ? u : v), y: a.y0 + (wide ? v : u), ch })).filter((p) => g[p.y][p.x] === '.' && !keep[p.y][p.x]);
  if (put.length === 0 || put.length < marks.length * most) return false;
  for (const p of put) g[p.y][p.x] = p.ch;
  if (whole(g)) return true;
  for (const p of put) g[p.y][p.x] = '.';
  return false;
}

/**
 * Gives every room an outline and one purpose, and the yard its own set (story mode). All choices come from `salt` and the
 * place of the room. Ways through stay clear: nothing stands beside a door or in a gap between two rooms.
 */
export function furnish(g: Grid, r: Recipe, rooms: Area[], yard: Area | null, salt: number): void {
  const within = (a: Area, x: number, y: number): boolean => x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1;
  const keep = g.map((row) => row.map(() => false));
  g.forEach((row, y) => row.forEach((c, x) => {
    if (c === '#' || (c === '.' && (rooms.some((a) => within(a, x, y)) || (yard && within(yard, x, y))))) return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) keep[y + dy][x + dx] = true;
  }));
  const used = new Map<RoomSet, number>();
  /** The set used least so far that fits, so no two rooms in a row are the same. */
  const dress = (a: Area, sets: readonly RoomSet[], h: number): void => {
    const order = [...sets].sort((p, q) => (used.get(p) ?? 0) - (used.get(q) ?? 0) || hash(h, sets.indexOf(p)) - hash(h, sets.indexOf(q)));
    const set = order.find((s) => draw(g, a, SETS[s], h, keep));
    if (set) used.set(set, (used.get(set) ?? 0) + 1);
  };
  if (yard) {
    dress(yard, r.rooms.yard, hash(salt, 77));
    for (let y = yard.y0; y <= yard.y1; y++) for (let x = yard.x0; x <= yard.x1; x++) keep[y][x] = true;
  }
  for (const a of rooms) {
    const h = hash(salt, a.x0, a.y0, a.x1, a.y1);
    draw(g, a, SHAPES[r.rooms.shapes[h % r.rooms.shapes.length]], hash(h, 1), keep, 0.4);
    dress(a, r.rooms.sets, hash(h, 2));
  }
}
