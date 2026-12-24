import type { CreatureRole, EnemyRole, Facing, Side, SpawnerRole, WeaponId } from '../core/types';
import { STAB_LANDS_MS, creatureFigure, hybridFigure, isHybrid, type UnitAct } from './creatures';
import { ORIGINALS } from '../core/world/story';
import { hireFace } from './facepick';
import { HIRE_COUNT, SOLDIER_H, SOLDIER_W, drawSoldier, type SoldierAct } from './soldier';

const TILE = 16;
export const FIGURE_W = SOLDIER_W;
export const FIGURE_H = SOLDIER_H;
/** How many pixel rows of a figure stand above the tile its feet are on. */
export const riseOf = (f: { height: number }): number => f.height - TILE;
export const RISE = riseOf({ height: FIGURE_H });
/** How far a soldier's head stands above the tile, for the marks that float over it. */
export const HEAD_RISE = 24;
/** How far a figure wider than its tile sticks out past it on the left; it stands centred. */
export const overhang = (f: { width: number }): number => (f.width - TILE) >> 1;

export type FigureView = 'n' | 'ne' | 'e' | 'se' | 's';
export type OriginalFigure = Lowercase<(typeof ORIGINALS)[number]>;
export type FigureSide = 'squad' | 'enemy' | Exclude<EnemyRole, CreatureRole | SpawnerRole | 'generator'> | OriginalFigure | `squad_${number}`;

export interface Figure {
  name: string;
  width: number;
  height: number;
  /** Row-major: a hex colour, or null for transparent. */
  pixels: (string | null)[];
}

const FACING_VIEW: FigureView[] = ['n', 'ne', 'e', 'se', 's'];
const COMPASS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;

/** A step is four of the eight frames of a walk. */
const STEP_FRAMES = 4;
/** When each frame of an act starts, in ms: the shot kicks at once, the grenade leaves the hand on the second frame, and
 *  the knife goes back first and then lands. */
export const THROW_AT = [0, 60, 130];
const FRAMES_AT = { fire: [0, 90, 200], throw: THROW_AT, stab: [0, STAB_LANDS_MS - 50, STAB_LANDS_MS + 100], flinch: [0, 90], reload: [0, 160, 380], heal: [0, 110] } as const;
const FALL_FRAMES = 4;
const BREATH_MS = 600;
/** How far breathed out: in, half, out, half. */
const BREATH = [0, 1, 2, 1];

export const STANDING: UnitAct = { pose: 'stand', age: 0, dur: 1 };

/** Which picture shows an act at its age: what the soldier does, how far along (0 to 1), and the end of its name. */
function frameOf({ pose, age, dur }: UnitAct): { act: SoldierAct; t: number; name: string } {
  const part = Math.max(0, Math.min(0.999, age / dur));
  if (pose === 'stand') {
    const out = BREATH[Math.floor(age / BREATH_MS) % BREATH.length];
    return { act: 'stand', t: out / 2, name: out ? `_breath${out}` : '' };
  }
  if (pose === 'step0' || pose === 'step1') {
    const k = (pose === 'step0' ? 0 : STEP_FRAMES) + Math.floor(part * STEP_FRAMES);
    return { act: 'walk', t: k / (2 * STEP_FRAMES), name: `_walk${k}` };
  }
  if (pose === 'aim') return { act: 'aim', t: 0, name: '_aim' };
  const at = pose === 'fall' ? null : FRAMES_AT[pose];
  const k = at ? Math.max(0, at.filter((ms) => age >= ms).length - 1) : Math.floor(part * FALL_FRAMES);
  return { act: pose, t: k / (at?.length ?? FALL_FRAMES), name: `_${pose}${k}` };
}

const soldiers = new Map<string, Figure>();
const masks = new Map<string, Uint8Array>();

/** A soldier with his weapon in the middle of what he is doing, seen from his own side of the eight. */
export function soldierFigure(side: FigureSide, facing: Facing, weapon: WeaponId, act: UnitAct = STANDING): Figure {
  const frame = frameOf(act);
  const name = `${side}_${weapon}_${COMPASS[facing]}${frame.name}`;
  let f = soldiers.get(name);
  if (!f) {
    f = { name, width: FIGURE_W, height: FIGURE_H, pixels: drawSoldier(side, weapon, facing, frame.act, frame.t + 1e-6) };
    soldiers.set(name, f);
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

/** Which look a unit wears: an enemy with a role has its own, and so has each of the four original soldiers. A hire looks like his portrait. */
export function figureSide(side: Side, role?: EnemyRole, name?: string): FigureSide {
  // the creatures have their own art; anything that asks for their side gets the plain enemy
  if (role === 'captive') return 'captive';
  if (side !== 'player') return role && !creatureFigure(role) ? (role as FigureSide) : 'enemy';
  return name && (ORIGINALS as readonly string[]).includes(name) ? (name.toLowerCase() as OriginalFigure) : name ? `squad_${hireFace(name, HIRE_COUNT)}` : 'squad';
}

/** What a unit looks like. A soldier is drawn from all eight sides; a creature facing 5, 6 or 7 is the mirror of 3, 2, 1. */
export function unitFigure(
  side: Side, facing: Facing, weapon: WeaponId, role?: EnemyRole, name?: string, act: UnitAct = STANDING, frame = 0,
): { figure: Figure; flip: boolean } {
  const flip = facing > 4;
  const view = FACING_VIEW[flip ? 8 - facing : facing];
  const own = isHybrid(role) ? hybridFigure(role, view, act) : creatureFigure(role, view, frame);
  if (own) return { figure: own, flip };
  return { figure: soldierFigure(figureSide(side, role, name), facing, weapon, act), flip: false };
}
