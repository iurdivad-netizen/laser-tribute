import { describe, expect, it } from 'vitest';
import { ATTACK_MS, FALL_MS, type UnitAct } from '../src/art/creatures';
import {
  FIGURE_H, FIGURE_W, HEAD_RISE, RISE, figureMask, flipFigure, overhang, riseOf, soldierFigure, unitFigure, type Figure, type FigureSide,
} from '../src/art/figure';
import { HIRES } from '../src/art/portraits';
import { HIRE_COUNT, muzzleAt } from '../src/art/soldier';
import type { Facing, WeaponId } from '../src/core/types';

const FACINGS: Facing[] = [0, 1, 2, 3, 4, 5, 6, 7];
const SIDES: FigureSide[] = ['squad', 'enemy', 'officer', 'rusher', 'flanker', 'sniper', 'alvarez', 'brandt', 'chen', 'dubois', 'captive'];
const WEAPONS: WeaponId[] = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'lance', 'spitter'];
const DIR = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const act = (pose: UnitAct['pose'], age = 0, dur = 100): UnitAct => ({ pose, age, dur });
const same = (a: Figure, b: Figure): boolean => a.pixels.join() === b.pixels.join();
/** The rows and columns that have a pixel. */
function box(f: Figure) {
  const at = f.pixels.flatMap((p, i) => (p ? [{ x: i % f.width, y: Math.floor(i / f.width) }] : []));
  const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('soldier figures', () => {
  it('stand centred on their tile, boots on its last rows, the head HEAD_RISE above it', () => {
    expect(RISE).toBe(FIGURE_H - 16);
    for (const side of SIDES) for (const facing of FACINGS) {
      const f = soldierFigure(side, facing, 'pistol');
      expect([f.width, f.height, f.pixels.length]).toEqual([FIGURE_W, FIGURE_H, FIGURE_W * FIGURE_H]);
      const { left, right, top, bottom } = box(f);
      const label = `${side} ${facing}`;
      expect(Math.abs((left + right) / 2 - overhang(f) - 7.5), label).toBeLessThan(5);
      expect(bottom - riseOf(f), label).toBeGreaterThanOrEqual(11);
      expect(bottom - riseOf(f), label).toBeLessThanOrEqual(15);
      expect(Math.abs(riseOf(f) - top - HEAD_RISE), label).toBeLessThanOrEqual(4);
    }
  });

  it('never touch the edge of their picture, whatever they do', () => {
    const acts = [act('stand'), act('step0', 30), act('step1', 60), act('aim'), act('fire'), act('throw'), act('throw', 70), act('stab', 120), act('flinch'), act('reload', 200), act('heal', 200), act('fall', 60), act('fall', 99)];
    for (const side of ['squad', 'officer'] as const) for (const facing of FACINGS) for (const a of acts) {
      const { left, right, top, bottom } = box(soldierFigure(side, facing, 'sniper', a));
      const label = `${side} ${facing} ${a.pose} ${a.age}`;
      expect(left, label).toBeGreaterThan(0);
      expect(right, label).toBeLessThan(FIGURE_W - 1);
      expect(top, label).toBeGreaterThan(0);
      expect(bottom, label).toBeLessThan(FIGURE_H);
    }
  });

  it('look different from every side, and are lit from the left on all of them instead of mirrored', () => {
    const views = FACINGS.map((f) => soldierFigure('squad', f, 'rifle'));
    expect(new Set(views.map((f) => f.pixels.join())).size).toBe(8);
    for (const f of [1, 2, 3] as const) expect(same(flipFigure(views[f]), views[8 - f])).toBe(false);
  });

  it('carry seven different weapons', () => {
    for (const facing of FACINGS) {
      expect(new Set(WEAPONS.map((w) => soldierFigure('squad', facing, w).pixels.join())).size, `${facing}`).toBe(WEAPONS.length);
    }
  });

  it('show the barrel past the shoulder from behind, standing and walking', () => {
    for (const facing of [1, 7] as const) for (const pose of ['stand', 'step0', 'step1'] as const) {
      const { left, right } = box(soldierFigure('squad', facing, 'rifle', act(pose)));
      const past = facing === 1 ? right - (overhang({ width: FIGURE_W }) + 7.5) : overhang({ width: FIGURE_W }) + 7.5 - left;
      expect(past, `${facing} ${pose}`).toBeGreaterThan(9);
    }
  });

  it('are the same object when asked for again', () => {
    expect(soldierFigure('squad', 2, 'rifle')).toBe(soldierFigure('squad', 2, 'rifle', act('stand')));
  });
});

describe('hires', () => {
  it('have a look for every portrait, each his own, and keep it by name', () => {
    expect(HIRE_COUNT).toBe(HIRES.length);
    const looks = Array.from({ length: HIRE_COUNT }, (_, n) => soldierFigure(`squad_${n}`, 3, 'rifle').pixels.join());
    expect(new Set(looks).size).toBeGreaterThan(HIRE_COUNT * 0.8); // a few helmets hide much the same head
    expect(unitFigure('player', 2, 'rifle', undefined, 'Abbott').figure).toBe(soldierFigure('squad_0', 2, 'rifle')); // the first name, the first portrait
    expect(unitFigure('player', 2, 'rifle', undefined, 'Zhou 2').figure).toBe(unitFigure('player', 2, 'rifle', undefined, 'Zhou 2').figure);
  });
});

describe('what a soldier does', () => {
  const frames = (pose: UnitAct['pose'], dur: number) =>
    new Set(Array.from({ length: 50 }, (_, i) => soldierFigure('squad', 2, 'rifle', act(pose, (i / 50) * dur, dur)).pixels.join())).size;

  it('has frames of its own: eight a walk, three a shot, a throw and a stab, four a fall, three a breath', () => {
    expect(frames('step0', 120) + frames('step1', 120)).toBe(8);
    expect(frames('fire', ATTACK_MS)).toBe(3);
    expect(frames('throw', 300)).toBe(3);
    expect(frames('stab', ATTACK_MS)).toBe(3);
    expect(frames('fall', FALL_MS)).toBe(4);
    expect([frames('flinch', 200), frames('reload', 560), frames('heal', 520)]).toEqual([2, 3, 2]);
    expect(frames('stand', 2400)).toBeGreaterThanOrEqual(2);
  });

  it('fires with the muzzle out in front of him, the way he faces', () => {
    for (const facing of FACINGS) for (const weapon of WEAPONS) {
      const m = muzzleAt('squad', weapon, facing)!;
      const [dx, dy] = DIR[facing];
      const label = `${weapon} ${facing}`;
      if (dx) expect(Math.sign(m.x - 8), label).toBe(dx);
      else expect(Math.abs(m.x - 8), label).toBeLessThanOrEqual(6);
      if (dy) expect(Math.sign(m.y - muzzleAt('squad', weapon, 2)!.y), label).toBe(dy);
    }
  });

  it('ends a fall flat on the floor', () => {
    const { top, bottom } = box(soldierFigure('squad', 2, 'rifle', act('fall', 99)));
    expect(bottom - top).toBeLessThan(22);
  });
});

describe('mirrors and masks', () => {
  it('flips left to right, and flipping twice gives the original', () => {
    const f = soldierFigure('squad', 1, 'rifle');
    const g = flipFigure(f);
    expect(g.pixels[20 * FIGURE_W + 13]).toBe(f.pixels[20 * FIGURE_W + (FIGURE_W - 1 - 13)]);
    expect(flipFigure(g).pixels).toEqual(f.pixels);
  });

  it('gives an opaque-pixel mask, mirrored when flipped, and caches it', () => {
    const f = soldierFigure('squad', 2, 'rifle');
    const plain = figureMask(f, false);
    const flipped = figureMask(f, true);
    expect([...plain]).toEqual(f.pixels.map((p) => (p === null ? 0 : 1)));
    expect([...flipped]).toEqual(flipFigure(f).pixels.map((p) => (p === null ? 0 : 1)));
    expect(figureMask(f, false)).toBe(plain);
  });

  it('draws a soldier from his own side of the eight, and mirrors only a creature', () => {
    FACINGS.forEach((facing, i) => {
      const view = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'][i];
      expect(unitFigure('player', facing, 'rifle')).toMatchObject({ flip: false, figure: { name: `squad_rifle_${view}` } });
      expect(unitFigure('enemy', facing, 'rifle')).toMatchObject({ flip: false, figure: { name: `enemy_rifle_${view}` } });
      expect(unitFigure('enemy', facing, 'rifle', 'riftstalker').flip).toBe(facing > 4);
    });
  });
});
