import type { GameState, Unit } from '../core/types';
import { figureSide, type Figure, type FigureSide } from './figure';
import { creatureFigure, creatureRemains, isHybrid } from './creatures';
import { DEAD_POSES, drawBody, type Lying } from './soldier';

/** The blood under a body: a bright red that stands out from the dark floor, with a lighter shine. */
export const POOL_COLOUR = { base: '#b3262c', light: '#d9453f' };

const DIM = 0.86;

const dim = (hex: string): string =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * DIM).toString(16).padStart(2, '0')).join('');

/** The colour of a pool of blood with a ragged edge at a pixel of a body's picture; `grown` (0 to 1) of its full size. */
function poolAt(n: number, width: number, height: number, index: number, grown: number): string | null {
  const flat = height === 16;
  const dx = ((n % width) - (width - 1) / 2) / (width / 2);
  const dy = (Math.floor(n / width) - (height - 1) / 2 - (flat ? 2 : 0)) / (flat ? 5.5 : height / 2 - 4);
  const angle = Math.atan2(dy, dx);
  const edge = grown * (0.84 + 0.1 * Math.sin(angle * 3 + index) + 0.07 * Math.sin(angle * 7 + index * 2));
  const out = Math.hypot(dx, dy) / edge;
  return out > 1 ? null : out > 0.72 && dy < 0 ? POOL_COLOUR.light : POOL_COLOUR.base;
}

const poses = new Map<string, Figure>();

const POOL_STEPS = 4;
/** The pool spreading under a soldier who falls, `part` (0 to 1) of the way down, for the body he will leave. */
export function spreadingPool({ width, height, name }: Figure, index: number, part: number): Figure {
  const step = Math.min(POOL_STEPS - 1, Math.floor(part * POOL_STEPS));
  const key = `${name}_pool${step}`;
  let f = poses.get(key);
  if (!f) {
    f = { name: key, width, height, pixels: Array.from({ length: width * height }, (_, n) => poolAt(n, width, height, index, step / POOL_STEPS)) };
    poses.set(key, f);
  }
  return f;
}

/** A dead soldier in one of the lying poses, over his pool of blood. */
export function corpsePose(side: FigureSide, index: number, head: Lying): Figure {
  const name = `corpse_${side === 'squad' ? 'player' : side}_${head}${index}`;
  let f = poses.get(name);
  if (!f) {
    const { width, height, pixels } = drawBody(side, index, head);
    const pooled = pixels.map((p, n) => (p ? dim(p) : poolAt(n, width, height, index, 1)));
    f = { name, width, height, pixels: pooled };
    poses.set(name, f);
  }
  return f;
}

/** A small fixed hash of a unit id, so a unit always breathes and lies the same way. */
export function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

export interface CorpseLook {
  image: Figure;
  /** The tile the picture starts on, counted from the unit's: a soldier lies over his own and the one beside or above or below it. */
  dx: -1 | 0;
  dy: -1 | 0;
  /** Which way a soldier's head points, and which of the poses it is. */
  head?: Lying;
  pose?: number;
  /** A hybrid's body: bigger than its tile, centred on it with its foot on the tile's last row, and mirrored or not. */
  body?: { flip: boolean };
}

/** A tile a body may stretch over: free, already explored (the shape must not give away unexplored map) and no other corpse on it. */
function roomFor(s: GameState, x: number, y: number): boolean {
  return s.tiles[y]?.[x]?.kind === 'floor' && !s.items.some((it) => it.pos.x === x && it.pos.y === y)
    && s.explored[y][x] && !s.units.some((o) => !o.alive && o.pos.x === x && o.pos.y === y);
}

/** How a dead unit lies: a soldier over two tiles where there is room, along the row before along the column, else curled up on one. */
export function corpseLook(s: GameState, u: Unit): CorpseLook {
  if (isHybrid(u.role)) return { image: creatureRemains(u.role), dx: 0, dy: 0, body: { flip: u.facing > 4 } };
  if (creatureFigure(u.role)) return { image: creatureRemains(u.role), dx: 0, dy: 0 };
  const h = hash(u.id);
  const { x, y } = u.pos;
  const first = h & 1 ? 1 : -1;
  const along = [first, -first].find((d) => roomFor(s, x + d, y));
  const down = [first, -first].find((d) => roomFor(s, x, y + d));
  const head: Lying = along ? (h & 2 ? 'left' : 'right') : down ? 'up' : 'curled';
  const pose = head === 'curled' ? 0 : (h >>> 8) % DEAD_POSES;
  return {
    image: corpsePose(figureSide(u.side, u.role, u.name), pose, head), head, pose,
    dx: along === -1 ? -1 : 0, dy: !along && down === -1 ? -1 : 0,
  };
}
