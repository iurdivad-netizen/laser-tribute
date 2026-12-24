import type { CreatureRole, EnemyRole, Facing, Side, SpawnerRole, StockWeaponId, WeaponId } from '../core/types';
import { creatureFigure, hybridFigure, isHybrid, type HybridAct } from './creatures';
import { ORIGINALS } from '../core/world/story';
import { FIGURE_DATA, FIGURE_HEIGHT, FIGURE_WIDTH } from './figures.generated';
import { recolour, type Ramp } from './recolour';

export const FIGURE_W = FIGURE_WIDTH;
export const FIGURE_H = FIGURE_HEIGHT;
/** How many pixel rows of a figure stand above the tile its feet are on. */
export const RISE = FIGURE_H - 16;
/** The same for a figure of any height. */
export const riseOf = (f: { height: number }): number => f.height - 16;
/** How far a figure wider than a soldier sticks out past its tile on the left; it stands centred. */
export const overhang = (f: { width: number }): number => (f.width - FIGURE_W) >> 1;

export type FigureView = 'n' | 'ne' | 'e' | 'se' | 's';
export type OriginalFigure = Lowercase<(typeof ORIGINALS)[number]>;
export type FigureSide = 'squad' | 'enemy' | Exclude<EnemyRole, CreatureRole | SpawnerRole | 'generator'> | OriginalFigure;

export const METAL = '#d0d0d0';
export const TIP = '#ffffff';
/** The muzzle while the weapon fires. */
export const FIRE_TIP = '#ffe14d';

/** Standing, one of the two walking steps, firing, or throwing. */
export type Pose = 'stand' | 'step0' | 'step1' | 'fire' | 'throw';
/** The throwing arm: the shoulder's row, and the hand and grenade it holds up. */
const SHOULDER_ROW = 18;
export const HAND = '#c98e6a';
const ARM_EDGE = '#141a10';
export const GRENADE = '#9ab06a';
/** Every figure's feet are on its last row; these bottom rows are the legs a walking step moves. */
const LIFT_ROWS = 6;
const STRIDE_ROWS = 4;

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FACING_VIEW: FigureView[] = ['n', 'ne', 'e', 'se', 's'];

export interface Figure {
  name: string;
  width: number;
  height: number;
  /** Row-major: a hex colour, or null for transparent. */
  pixels: (string | null)[];
}

/** Where the hands are (the stamp's grip cell goes here) and which way the weapon points, per view. Tuned by eye in the dev gallery. */
export const WEAPON_AT: Record<FigureView, { x: number; y: number; dx: number; dy: number }> = {
  n: { x: 14, y: 22, dx: 0, dy: -1 },
  ne: { x: 11, y: 20, dx: 1, dy: -1 },
  e: { x: 10, y: 21, dx: 1, dy: 0 },
  se: { x: 11, y: 20, dx: 1, dy: 1 },
  s: { x: 13, y: 22, dx: 0, dy: 1 },
};

/** Dark gun-metal for the receiver, grip and magazine, and brown for a wooden stock. */
export const GUNMETAL = '#7d848e';
export const STOCK = '#9a6232';
const STAMP_COLOUR: Record<string, string> = { d: GUNMETAL, m: METAL, s: STOCK, '*': TIP };

export interface WeaponStamp {
  /** `.` nothing, `d` gun-metal, `m` light metal, `s` stock, `*` the muzzle (exactly one). */
  rows: string[];
  /** The [column, row] of the cell that sits on the hands, at WEAPON_AT. */
  hand: [number, number];
}

/**
 * Each weapon drawn by hand per view, so its shape tells it apart at game size: a pistol is a short block, an smg has a
 * hanging magazine and a stub stock, a shotgun a thick barrel with a pump, a rifle a magazine and a wooden stock, a
 * sniper rifle a scope and a long stock. West facings are mirrors.
 */
export const WEAPON_STAMPS: Record<StockWeaponId, Record<FigureView, WeaponStamp>> = {
  pistol: {
    n: { rows: ['*.', 'm.', 'dd'], hand: [0, 2] },
    ne: { rows: ['..*', '.m.', 'dd.'], hand: [0, 2] },
    e: { rows: ['ddm*', 'd...'], hand: [0, 1] },
    se: { rows: ['dd.', '.m.', '..*'], hand: [0, 0] },
    s: { rows: ['dd', 'dm', '.*'], hand: [1, 0] },
  },
  smg: {
    n: { rows: ['*.', 'm.', 'dd', 'dd', 'd.', 's.'], hand: [0, 4] },
    ne: { rows: ['....*', '...m.', '..dd.', '.dd..', '..d..', '..d..'], hand: [1, 3] },
    e: { rows: ['ddddmm*', '..d.d..', '....d..'], hand: [2, 1] },
    se: { rows: ['.dd...', '..dd..', '..d.m.', '..d..*'], hand: [1, 0] },
    s: { rows: ['.s', '.d', 'dd', 'dm', '.*'], hand: [1, 1] },
  },
  shotgun: {
    n: { rows: ['*.', 'mm', 'dd', 'mm', 'd.', 's.', 's.'], hand: [0, 4] },
    ne: { rows: ['......*', '.....mm', '....mm.', '...dd..', '..d....', '.s.....', 's......'], hand: [2, 4] },
    e: { rows: ['ssddmmmm*', 's..d.ddd.'], hand: [3, 1] },
    se: { rows: ['s......', '.s.....', '..d....', '...dd..', '....mm.', '.....mm', '......*'], hand: [2, 2] },
    s: { rows: ['.s', '.s', '.d', 'mm', 'dd', 'mm', '.*'], hand: [1, 2] },
  },
  rifle: {
    n: { rows: ['*.', 'm.', 'm.', 'md', 'dd', 'd.', 's.', 's.', 's.'], hand: [0, 5] },
    ne: { rows: ['......*', '.....m.', '....m..', '...d...', '..d.d..', '.s...d.', 's......'], hand: [2, 4] },
    e: { rows: ['sssddmmmm*', 'ss..d.d...', '......d...'], hand: [4, 1] },
    se: { rows: ['s......', '.s.....', '..d....', '...d...', '..d.m..', '.d...m.', '......*'], hand: [2, 2] },
    s: { rows: ['.s', '.s', '.s', '.d', 'dd', 'dm', '.m', '.m', '.*'], hand: [1, 3] },
  },
  sniper: {
    n: { rows: ['*.', 'm.', 'm.', 'md', 'md', 'm.', 'd.', 'd.', 's.', 's.', 's.'], hand: [0, 7] },
    ne: { rows: ['.....d.*', '....d.m.', '.....m..', '....d...', '...d....', '..s.....', 'ss......'], hand: [3, 4] },
    e: { rows: ['.....ddd....', 'ssssdddmmmm*', 'ss....d.....'], hand: [6, 2] },
    se: { rows: ['s.......', '.s......', '..s.....', '...d....', '....d.d.', '.....m.d', '......m.', '.......*'], hand: [3, 3] },
    s: { rows: ['.s', '.s', 'ds', 'dd', 'dm', '.m', '.m', '.m', '.m', '.*'], hand: [1, 3] },
  },
};

/** A prisoner is a recruit out of uniform: the helmet's blue becomes hair, the blue below the chin a prison suit. */
const CHIN_ROW = 15;
const HAIR: Ramp = { shadow: '#2a1a12', mid: '#6b4428', light: '#9a6a42' };
const PRISON_SUIT: Ramp = { shadow: '#7a3208', mid: '#e0701a', light: '#ffab52' };
const UNIFORM = { lo: 0, hi: 0.3 };
const isUniform = (hex: string): boolean => parseInt(hex.slice(5, 7), 16) - parseInt(hex.slice(1, 3), 16) > 40;

const figureData = (side: FigureSide): (typeof FIGURE_DATA)['squad'] => FIGURE_DATA[side === 'captive' ? 'squad' : side];

/** The pixels of `rows`, the first of them on figure row `top`, in the side's own colours. */
function paint(side: FigureSide, rows: string[], top: number): (string | null)[] {
  const { palette } = figureData(side);
  const pixels = rows.flatMap((row) => [...row].map((ch) => (ch === '.' ? null : palette[DIGITS.indexOf(ch)])));
  if (side !== 'captive') return pixels;
  const dressed = (ramp: Ramp) => recolour({ name: '', width: FIGURE_W, height: rows.length, pixels }, ramp, '', UNIFORM).pixels;
  const [hair, suit] = [dressed(HAIR), dressed(PRISON_SUIT)];
  return pixels.map((p, i) => (p && isUniform(p) ? (top + Math.floor(i / FIGURE_W) < CHIN_ROW ? hair : suit)[i] : p));
}

const bodies = new Map<string, Figure>();
const armed = new Map<string, Figure>();
const masks = new Map<string, Uint8Array>();

export function bodyFigure(side: FigureSide, view: FigureView): Figure {
  const key = `${side}_${view}`;
  let f = bodies.get(key);
  if (!f) {
    f = { name: key, width: FIGURE_W, height: FIGURE_H, pixels: paint(side, figureData(side).views[view], 0) };
    bodies.set(key, f);
  }
  return f;
}

/** The body with the drawn legs of a walking step in place of its own, for the sides that have them. */
function walkedPixels(body: Figure, side: FigureSide, view: FigureView, step: 0 | 1): (string | null)[] | null {
  const { walk } = figureData(side);
  if (!walk) return null;
  const legs = walk[view][step];
  const top = FIGURE_H - legs.length;
  return [...body.pixels.slice(0, top * FIGURE_W), ...paint(side, legs, top)];
}

/**
 * The body's pixels in a walking step for a side with no drawn legs: seen from the front or back one leg (left or right of the middle) is lifted a
 * pixel; seen from the side or a diagonal the feet move a pixel forward (step0) or back (step1).
 */
function steppedPixels(body: Figure, view: FigureView, step: 0 | 1): (string | null)[] {
  const src = body.pixels;
  const out = [...src];
  const at = (x: number, y: number) => (x < 0 || x >= FIGURE_W || y >= FIGURE_H ? null : src[y * FIGURE_W + x]);
  if (view === 'n' || view === 's') {
    for (let y = FIGURE_H - LIFT_ROWS; y < FIGURE_H; y++) {
      for (let x = 0; x < FIGURE_W; x++) if ((x < FIGURE_W / 2) === (step === 0)) out[y * FIGURE_W + x] = at(x, y + 1);
    }
  } else {
    const d = step === 0 ? 1 : -1;
    for (let y = FIGURE_H - STRIDE_ROWS; y < FIGURE_H; y++) for (let x = 0; x < FIGURE_W; x++) out[y * FIGURE_W + x] = at(x - d, y);
  }
  return out;
}

/**
 * Raises the throwing arm, a grenade in its fist: out of the shoulder on the side away from where the soldier faces
 * (the right, seen from the front or back), in the sleeve's own colour.
 */
function raiseArm(pixels: (string | null)[], view: FigureView): void {
  const side = view === 'n' || view === 's' ? 1 : -1;
  const columns = [...Array(FIGURE_W).keys()].filter((x) => pixels[SHOULDER_ROW * FIGURE_W + x] !== null);
  if (columns.length === 0) return;
  const edge = side > 0 ? Math.max(...columns) : Math.min(...columns);
  const sleeve = pixels[SHOULDER_ROW * FIGURE_W + edge - side] ?? pixels[SHOULDER_ROW * FIGURE_W + edge];
  const put = (out: number, up: number, colour: string | null): void => {
    const x = edge + side * out;
    if (x >= 0 && x < FIGURE_W) pixels[(SHOULDER_ROW - up) * FIGURE_W + x] = colour;
  };
  const arm: [number, number, string | null][] = [
    [0, 0, sleeve], [1, 0, sleeve], [1, 1, sleeve], [2, 1, sleeve], [2, 2, sleeve], [2, 3, sleeve], [2, 4, sleeve],
    [2, 5, HAND], [2, 6, GRENADE], [2, 7, GRENADE], [1, 6, GRENADE], [1, 7, GRENADE],
  ];
  for (const [out, up, colour] of arm) put(out, up, colour);
  // a dark edge where the arm stands clear of the body, as the figure has all round
  for (let up = -1; up <= 8; up++) {
    const out = up < 1 ? 1 : up > 7 ? 2 : 3;
    const x = edge + side * out;
    if (x >= 0 && x < FIGURE_W && pixels[(SHOULDER_ROW - up) * FIGURE_W + x] === null) put(out, up, ARM_EDGE);
  }
}

/** The two drops are held like the stock gun they look most like: the lance like a sniper rifle, the spitter like a shotgun. */
const STAMP_OF: Record<WeaponId, StockWeaponId> = { pistol: 'pistol', rifle: 'rifle', shotgun: 'shotgun', smg: 'smg', sniper: 'sniper', lance: 'sniper', spitter: 'shotgun' };

/** The body with its weapon stamp painted in, the muzzle white (yellow, with a flash past it, when firing). */
export function armedFigure(side: FigureSide, view: FigureView, weapon: WeaponId, pose: Pose = 'stand'): Figure {
  const key = pose === 'stand' ? `${side}_${weapon}_${view}` : `${side}_${weapon}_${view}_${pose}`;
  let f = armed.get(key);
  if (!f) {
    const body = bodyFigure(side, view);
    // the legs move before the weapon is painted, so a weapon that reaches down over them stays whole
    const step = pose === 'step0' ? 0 : pose === 'step1' ? 1 : null;
    const pixels = step === null ? [...body.pixels] : walkedPixels(body, side, view, step) ?? steppedPixels(body, view, step);
    const at = WEAPON_AT[view];
    const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < FIGURE_W && y < FIGURE_H;
    const stamp = WEAPON_STAMPS[STAMP_OF[weapon]][view];
    let tip: [number, number] | null = null;
    // a prisoner has no weapon
    if (side !== 'captive') stamp.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const x = at.x + c - stamp.hand[0];
      const y = at.y + r - stamp.hand[1];
      if (!inside(x, y)) throw new Error(`${key}: weapon pixel ${x},${y} is outside the figure`);
      if (!(ch in STAMP_COLOUR)) throw new Error(`${key}: unknown weapon stamp character '${ch}'`);
      if (ch === '*') tip = [x, y];
      pixels[y * FIGURE_W + x] = ch === '*' && pose === 'fire' ? FIRE_TIP : STAMP_COLOUR[ch];
    }));
    if (pose === 'throw') raiseArm(pixels, view);
    // firing: a flash one pixel past the muzzle, where it still fits on the figure
    if (pose === 'fire' && tip) {
      const [x, y] = [tip[0] + at.dx, tip[1] + at.dy];
      if (inside(x, y)) pixels[y * FIGURE_W + x] = FIRE_TIP;
    }
    f = { name: key, width: FIGURE_W, height: FIGURE_H, pixels };
    armed.set(key, f);
  }
  return f;
}

export function flipFigure(f: Figure): Figure {
  const pixels: (string | null)[] = [];
  for (let y = 0; y < f.height; y++) {
    for (let x = 0; x < f.width; x++) pixels.push(f.pixels[y * f.width + (f.width - 1 - x)]);
  }
  return { ...f, name: `${f.name}:flip`, pixels };
}

/** 1 where the figure has a pixel, as drawn (mirrored when `flip`); the same array is returned for the same figure. */
export function figureMask(f: Figure, flip: boolean): Uint8Array {
  const key = flip ? `${f.name}:flip` : f.name;
  let m = masks.get(key);
  if (!m) {
    const source = flip ? flipFigure(f) : f;
    m = Uint8Array.from(source.pixels, (p) => (p === null ? 0 : 1));
    masks.set(key, m);
  }
  return m;
}

/** Which set of figures a unit wears: an enemy with a role has its own, and so has each of the four original soldiers. */
export function figureSide(side: Side, role?: EnemyRole, name?: string): FigureSide {
  // the creatures have their own art; anything that asks for their side gets the plain enemy
  if (role === 'captive') return 'captive';
  if (side !== 'player') return role && !creatureFigure(role) ? (role as FigureSide) : 'enemy';
  return name && (ORIGINALS as readonly string[]).includes(name) ? (name.toLowerCase() as OriginalFigure) : 'squad';
}

/** Facings 0 to 4 have their own view; 5, 6, 7 are the horizontal mirror of 3, 2, 1. */
export function unitFigure(
  side: Side, facing: Facing, weapon: WeaponId, role?: EnemyRole, name?: string, pose: Pose = 'stand', frame = 0, act?: HybridAct,
): { figure: Figure; flip: boolean } {
  const flip = facing > 4;
  const base = flip ? 8 - facing : facing;
  const own = act && isHybrid(role) ? hybridFigure(role, FACING_VIEW[base], act) : creatureFigure(role, FACING_VIEW[base], frame);
  if (own) return { figure: own, flip };
  return { figure: armedFigure(figureSide(side, role, name), FACING_VIEW[base], weapon, pose), flip };
}
