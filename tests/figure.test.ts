import { describe, expect, it } from 'vitest';
import {
  FIGURE_H, FIGURE_W, FIRE_TIP, GUNMETAL, METAL, RISE, STOCK, TIP, WEAPON_AT, WEAPON_STAMPS, armedFigure, bodyFigure, figureMask, flipFigure, unitFigure,
  type FigureSide, type FigureView,
} from '../src/art/figure';
import type { Facing, StockWeaponId, WeaponId } from '../src/core/types';

const VIEWS: FigureView[] = ['n', 'ne', 'e', 'se', 's'];
const SIDES: FigureSide[] = ['squad', 'enemy', 'officer', 'rusher', 'flanker', 'sniper', 'alvarez', 'brandt', 'chen', 'dubois'];
const WEAPONS: StockWeaponId[] = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'];
const WEAPON_COLOURS = [GUNMETAL, METAL, STOCK, TIP];
const DIR: Record<FigureView, [number, number]> = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1] };

/** The pixels a weapon added to a body, as {x, y, colour}. */
function added(side: FigureSide, view: FigureView, weapon: WeaponId) {
  const body = bodyFigure(side, view);
  const armed = armedFigure(side, view, weapon);
  const out: { x: number; y: number; colour: string }[] = [];
  armed.pixels.forEach((p, i) => {
    if (p !== body.pixels[i]) out.push({ x: i % FIGURE_W, y: Math.floor(i / FIGURE_W), colour: p as string });
  });
  return out;
}

describe('figures', () => {
  it('are 16 wide, about two tiles tall, with RISE the part above the tile', () => {
    expect(FIGURE_W).toBe(16);
    expect(FIGURE_H).toBeGreaterThanOrEqual(30);
    expect(RISE).toBe(FIGURE_H - 16);
    for (const side of SIDES) for (const view of VIEWS) {
      const f = bodyFigure(side, view);
      expect(f.width).toBe(FIGURE_W);
      expect(f.height).toBe(FIGURE_H);
      expect(f.pixels).toHaveLength(FIGURE_W * FIGURE_H);
      expect(f.pixels.some((p) => p !== null), `${side} ${view}`).toBe(true);
    }
  });

  it('have their feet on the bottom row in every view', () => {
    for (const side of SIDES) for (const view of VIEWS) {
      const f = bodyFigure(side, view);
      const bottom = f.pixels.slice((FIGURE_H - 1) * FIGURE_W);
      expect(bottom.some((p) => p !== null), `${side} ${view}`).toBe(true);
    }
  });

  it('keep the squad and the enemy apart: different pixels', () => {
    for (const view of VIEWS) {
      expect(bodyFigure('squad', view).pixels).not.toEqual(bodyFigure('enemy', view).pixels);
    }
  });
});

describe('the painted weapon', () => {
  it('points the way each view faces, for every weapon and side', () => {
    for (const view of VIEWS) {
      expect([WEAPON_AT[view].dx, WEAPON_AT[view].dy]).toEqual(DIR[view]);
      for (const side of SIDES) for (const weapon of WEAPONS) {
        const tip = added(side, view, weapon).filter((p) => p.colour === TIP);
        expect(tip, `${side} ${weapon} ${view}`).toHaveLength(1);
        const at = WEAPON_AT[view];
        const [vx, vy] = DIR[view];
        if (vx !== 0) expect(Math.sign(tip[0].x - at.x), `${weapon} ${view} x`).toBe(vx);
        if (vy !== 0) expect(Math.sign(tip[0].y - at.y), `${weapon} ${view} y`).toBe(vy);
      }
    }
  });

  it('is longer for a rifle than for a pistol in every view, and never empty', () => {
    for (const view of VIEWS) {
      const rifle = added('squad', view, 'rifle').length;
      const pistol = added('squad', view, 'pistol').length;
      expect(rifle, view).toBeGreaterThan(pistol);
      expect(pistol, view).toBeGreaterThanOrEqual(2);
    }
  });

  it('uses only the weapon colours, and stays inside the figure box', () => {
    for (const side of SIDES) for (const view of VIEWS) for (const weapon of WEAPONS) {
      for (const p of added(side, view, weapon)) {
        expect(WEAPON_COLOURS).toContain(p.colour);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThan(FIGURE_W);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThan(FIGURE_H);
      }
    }
  });

  it('has one muzzle per stamp, and the hand cell is part of the weapon', () => {
    for (const weapon of WEAPONS) for (const view of VIEWS) {
      const { rows, hand } = WEAPON_STAMPS[weapon][view];
      expect(rows.join('').split('*').length - 1, `${weapon} ${view}`).toBe(1);
      expect(rows[hand[1]][hand[0]], `${weapon} ${view}`).not.toBe('.');
    }
  });

  it('gives the five weapons five different shapes in every view', () => {
    for (const view of VIEWS) {
      const shapes = WEAPONS.map((w) => JSON.stringify(added('squad', view, w)));
      expect(new Set(shapes).size, view).toBe(WEAPONS.length);
    }
  });

  it('starts at the body: the first barrel pixel is on or next to an opaque body pixel', () => {
    for (const side of SIDES) for (const view of VIEWS) {
      const body = bodyFigure(side, view);
      const at = WEAPON_AT[view];
      const opaque = (x: number, y: number) => x >= 0 && y >= 0 && x < FIGURE_W && y < FIGURE_H && body.pixels[y * FIGURE_W + x] !== null;
      const touches = opaque(at.x, at.y) || opaque(at.x - 1, at.y) || opaque(at.x + 1, at.y) || opaque(at.x, at.y - 1) || opaque(at.x, at.y + 1);
      expect(touches, `${side} ${view} weapon start ${at.x},${at.y} floats in the air`).toBe(true);
    }
  });
});

describe('mirrors and masks', () => {
  it('flips left to right, and flipping twice gives the original', () => {
    const f = armedFigure('squad', 'ne', 'rifle');
    const g = flipFigure(f);
    expect(g.pixels[0 * FIGURE_W + 0]).toBe(f.pixels[0 * FIGURE_W + (FIGURE_W - 1)]);
    expect(g.pixels[20 * FIGURE_W + 3]).toBe(f.pixels[20 * FIGURE_W + (FIGURE_W - 1 - 3)]);
    expect(flipFigure(g).pixels).toEqual(f.pixels);
  });

  it('gives an opaque-pixel mask, mirrored when flipped, and caches it', () => {
    const f = armedFigure('squad', 'e', 'rifle');
    const plain = figureMask(f, false);
    const flipped = figureMask(f, true);
    expect(plain).toHaveLength(FIGURE_W * FIGURE_H);
    f.pixels.forEach((p, i) => expect(plain[i]).toBe(p === null ? 0 : 1));
    for (let y = 0; y < FIGURE_H; y++) for (let x = 0; x < FIGURE_W; x++) {
      expect(flipped[y * FIGURE_W + x]).toBe(plain[y * FIGURE_W + (FIGURE_W - 1 - x)]);
    }
    expect(figureMask(f, false)).toBe(plain);
  });

  it('maps facings 0 to 4 to the five views and 5, 6, 7 to the mirrors of 3, 2, 1, per weapon and side', () => {
    const expected: [Facing, FigureView, boolean][] = [
      [0, 'n', false], [1, 'ne', false], [2, 'e', false], [3, 'se', false], [4, 's', false],
      [5, 'se', true], [6, 'e', true], [7, 'ne', true],
    ];
    for (const weapon of WEAPONS) {
      for (const [facing, view, flip] of expected) {
        const p = unitFigure('player', facing, weapon);
        expect(p.flip).toBe(flip);
        expect(p.figure.name).toBe(`squad_${weapon}_${view}`);
        const e = unitFigure('enemy', facing, weapon);
        expect(e.flip).toBe(flip);
        expect(e.figure.name).toBe(`enemy_${weapon}_${view}`);
      }
    }
  });
});

describe('posed figures', () => {
  const rowsChanged = (a: (string | null)[], b: (string | null)[]) =>
    [...new Set(a.flatMap((p, i) => (p !== b[i] ? [Math.floor(i / FIGURE_W)] : [])))];

  it('walking steps move only the legs, and the two steps differ', () => {
    for (const side of SIDES) for (const view of VIEWS) {
      const stand = armedFigure(side, view, 'rifle');
      const a = armedFigure(side, view, 'rifle', 'step0');
      const b = armedFigure(side, view, 'rifle', 'step1');
      for (const step of [a, b]) {
        const rows = rowsChanged(step.pixels, stand.pixels);
        expect(rows.length, `${side} ${view}`).toBeGreaterThan(0);
        // these have drawn walking legs, 8 rows; the others shift their own bottom 6
        expect(Math.min(...rows), `${side} ${view}`).toBeGreaterThanOrEqual(FIGURE_H - (['squad', 'enemy', 'officer', 'rusher', 'flanker', 'alvarez', 'brandt', 'chen', 'dubois'].includes(side) ? 8 : 6));
        expect(step.pixels.length).toBe(FIGURE_W * FIGURE_H);
      }
      expect(a.pixels).not.toEqual(b.pixels);
    }
  });

  it('a step keeps the whole weapon, even one that reaches down over the legs', () => {
    for (const view of VIEWS) for (const weapon of WEAPONS) {
      const stand = armedFigure('squad', view, weapon);
      const step = armedFigure('squad', view, weapon, 'step0');
      added('squad', view, weapon).forEach(({ x, y }) => expect(step.pixels[y * FIGURE_W + x]).toBe(stand.pixels[y * FIGURE_W + x]));
    }
  });

  it('firing lights the muzzle and changes nothing but the weapon', () => {
    for (const side of SIDES) for (const view of VIEWS) for (const weapon of WEAPONS) {
      const body = bodyFigure(side, view);
      const fire = armedFigure(side, view, weapon, 'fire');
      expect(fire.pixels).toContain(FIRE_TIP);
      expect(fire.pixels).not.toContain(TIP);
      fire.pixels.forEach((p, i) => {
        if (p !== body.pixels[i]) expect([GUNMETAL, METAL, STOCK, FIRE_TIP]).toContain(p);
      });
    }
  });

  it('firing adds a flash one pixel past the muzzle where it fits, and none where it would leave the figure', () => {
    for (const view of VIEWS) for (const weapon of WEAPONS) {
      const tip = added('squad', view, weapon).find((p) => p.colour === TIP)!;
      const fire = armedFigure('squad', view, weapon, 'fire');
      const x = tip.x + WEAPON_AT[view].dx;
      const y = tip.y + WEAPON_AT[view].dy;
      const flashes = fire.pixels.filter((p) => p === FIRE_TIP).length;
      const fits = x >= 0 && y >= 0 && x < FIGURE_W && y < FIGURE_H;
      expect(flashes, `${weapon} ${view}`).toBe(fits ? 2 : 1);
      if (fits) expect(fire.pixels[y * FIGURE_W + x]).toBe(FIRE_TIP);
    }
  });

  it('unitFigure passes the pose on and keeps standing figure names unchanged', () => {
    expect(unitFigure('player', 2, 'rifle').figure.name).toBe('squad_rifle_e');
    expect(unitFigure('player', 6, 'rifle', undefined, undefined, 'step1')).toEqual({ figure: armedFigure('squad', 'e', 'rifle', 'step1'), flip: true });
  });
});
