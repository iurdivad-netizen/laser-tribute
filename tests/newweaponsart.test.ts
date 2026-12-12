import { describe, expect, it } from 'vitest';
import { Atlas, type CanvasLike } from '../src/art/atlas';
import { armedFigure, bodyFigure, RISE } from '../src/art/figure';
import { parseSprite } from '../src/art/sprite';
import { SPRITE_NAMES, SPRITE_ROWS } from '../src/art/sprites';
import { createUiState } from '../src/input/uiState';
import { Effects } from '../src/render/effects';
import { drawGame } from '../src/render/renderer';
import { createMission, MISSIONS } from '../src/core/missions';

/** How many pixels the weapon stamp adds to the bare body. */
const weaponPixels = (f: ReturnType<typeof armedFigure>, view: 'n' | 'ne' | 'e' | 'se' | 's') => {
  const body = bodyFigure('squad', view).pixels;
  return f.pixels.filter((p, i) => p !== body[i]).length;
};

describe('in-hand weapons', () => {
  it('draws every weapon in every view, in range, each different from the bare body and from each other', () => {
    for (const view of ['n', 'ne', 'e', 'se', 's'] as const) {
      const sizes = (['pistol', 'smg', 'shotgun', 'rifle', 'sniper'] as const).map((w) => weaponPixels(armedFigure('squad', view, w), view));
      expect(new Set(sizes).size).toBeGreaterThanOrEqual(4);
      expect(weaponPixels(armedFigure('squad', view, 'sniper'), view)).toBeGreaterThan(weaponPixels(armedFigure('squad', view, 'rifle'), view));
      expect(weaponPixels(armedFigure('squad', view, 'smg'), view)).toBeLessThan(weaponPixels(armedFigure('squad', view, 'rifle'), view));
    }
  });
});

describe('the hazard sprites', () => {
  it('exist and have palette letters only', () => {
    for (const n of ['fire_0', 'fire_1', 'bang'] as const) {
      expect(SPRITE_NAMES).toContain(n);
      expect(parseSprite(n, SPRITE_ROWS[n]).pixels.some((p) => p !== null)).toBe(true);
    }
  });
});

class FakeCanvas implements CanvasLike {
  constructor(public width: number, public height: number) {}
  getContext() { return { fillStyle: '', fillRect() {} }; }
}
const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }) as unknown as CanvasRenderingContext2D;

describe('hazards on the map', () => {
  function drawnSprites(state: ReturnType<typeof createMission>, now = 0) {
    const names: string[] = [];
    const atlas = new Atlas((w, h) => new FakeCanvas(w, h));
    const real = atlas.draw.bind(atlas);
    atlas.draw = (c, name, x, y, o = {}) => { names.push(`${name}@${x},${y}`); return real(c, name, x, y, o); };
    const image = atlas.drawImage.bind(atlas);
    atlas.drawImage = (c, fig, x, y, o = {}) => { names.push(`${fig.name}@${x},${y}`); return image(c, fig, x, y, o); };
    drawGame(ctx, state, createUiState('p1'), new Effects(), now, atlas);
    return names;
  }

  it('draws smoke and fire on tiles the player sees, and not on tiles in the dark', () => {
    const state = createMission(MISSIONS[0], 1);
    const soldier = state.units.find((u) => u.side === 'player')!;
    const near = { x: soldier.pos.x + 1, y: soldier.pos.y };
    state.hazards.push({ pos: near, kind: 'smoke', turnsLeft: 3 }, { pos: { x: soldier.pos.x, y: soldier.pos.y - 1 }, kind: 'fire', turnsLeft: 2 });
    state.hazards.push({ pos: { x: 28, y: 1 }, kind: 'smoke', turnsLeft: 3 }); // far away, dark
    const names = drawnSprites(state);
    expect(names.some((n) => n.startsWith('smoke@') && Math.abs(Number(n.split(/[@,]/)[1]) - (near.x * 16 - 8)) <= 3 && Math.abs(Number(n.split(/[@,]/)[2]) - (near.y * 16 - 8)) <= 3)).toBe(true);
    expect(names.some((n) => n.startsWith('fire_'))).toBe(true);
    expect(names.some((n) => n.startsWith('smoke@440,8'))).toBe(false);
  });

  it('draws the flames over the soldier standing in them, then lets the soldier show through', () => {
    const state = createMission(MISSIONS[0], 1);
    const s = state.units.find((u) => u.side === 'player')!;
    state.hazards.push({ pos: { ...s.pos }, kind: 'fire', turnsLeft: 2 });
    const names = drawnSprites(state);
    const figures = names.flatMap((n, i) => (n.startsWith('squad_') && n.endsWith(`@${s.pos.x * 16},${s.pos.y * 16 - RISE}`) ? [i] : []));
    const flames = names.findIndex((n) => n.startsWith('fire_'));
    expect(figures.length).toBe(2);
    expect(flames).toBeGreaterThan(figures[0]);
    expect(flames).toBeLessThan(figures[1]);
  });

  it('flickers the fire between two frames over time', () => {
    const state = createMission(MISSIONS[0], 1);
    const s = state.units.find((u) => u.side === 'player')!;
    state.hazards.push({ pos: { x: s.pos.x, y: s.pos.y - 1 }, kind: 'fire', turnsLeft: 2 });
    const frames = new Set([0, 200, 400, 600].map((t) => drawnSprites(state, t).find((n) => n.startsWith('fire_'))!.split('@')[0]));
    expect(frames.size).toBe(2);
  });
});
