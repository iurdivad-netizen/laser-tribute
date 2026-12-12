import { describe, expect, it } from 'vitest';
import { Atlas, type CanvasLike } from '../src/art/atlas';
import { corpseLook } from '../src/art/corpse';
import { itemImage } from '../src/art/theme';
import { createMission, MISSIONS } from '../src/core/missions';
import { createUiState } from '../src/input/uiState';
import { createCamera, followTile, tileToScreen } from '../src/render/camera';
import { Effects, LOB_MS } from '../src/render/effects';
import { drawGame } from '../src/render/renderer';
import { computeLayout } from '../src/ui/layout';

class FakeCanvas implements CanvasLike {
  constructor(public width: number, public height: number) {}
  getContext() { return { fillStyle: '', fillRect() {} }; }
}
const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }) as unknown as CanvasRenderingContext2D;

describe('a death by a thrown grenade', () => {
  it('leaves the victim standing until the grenade lands, then lies him down', () => {
    const state = createMission(MISSIONS[0], 1);
    const [victim, thrower] = state.units.filter((u) => u.side === 'player');
    victim.alive = false;
    victim.hp = 0;
    const fx = new Effects();
    fx.reducedMotion = true;
    fx.add([
      { type: 'grenade', kind: 'frag', hazards: [], stunned: [], unitId: thrower.id, from: thrower.pos, at: victim.pos, hits: [], doorsDestroyed: [] },
      { type: 'died', unitId: victim.id, at: victim.pos },
    ], 0);
    const corpse = corpseLook(state, victim).image.name;
    const drawn = (now: number) => {
      const names: string[] = [];
      const atlas = new Atlas((w, h) => new FakeCanvas(w, h));
      atlas.drawImage = (_c, fig) => { names.push(fig.name); return true; };
      drawGame(ctx, state, createUiState(thrower.id), fx, now, atlas);
      return names.filter((n) => n.startsWith(corpse)).length;
    };
    expect(fx.standing(victim.id, LOB_MS - 1)).toBe(true);
    expect(drawn(LOB_MS - 1)).toBe(0);
    expect(fx.standing(victim.id, LOB_MS)).toBe(false);
    expect(drawn(LOB_MS)).toBeGreaterThan(0);
  });

  it('does not hold up anyone who dies without a throw', () => {
    const fx = new Effects();
    fx.add([{ type: 'died', unitId: 'e1', at: { x: 4, y: 4 } }], 0);
    expect(fx.standing('e1', 0)).toBe(false);
  });
});

describe('a smoke or incendiary throw', () => {
  it('shows no smoke or fire on its tiles until the grenade lands', () => {
    const at = { x: 4, y: 4 };
    const fx = new Effects();
    fx.add([{ type: 'grenade', kind: 'smoke', hazards: [at], stunned: [], unitId: 'p1', from: { x: 1, y: 4 }, at, hits: [], doorsDestroyed: [] }], 0);
    expect(fx.veiled(at, LOB_MS - 1)).toBe(true);
    expect(fx.veiled({ x: 5, y: 4 }, 0)).toBe(false);
    expect(fx.veiled(at, LOB_MS)).toBe(false);
  });
});

describe('the camera on a landscape phone', () => {
  it('can bring every map edge out from under the status and detail strips', () => {
    const layout = computeLayout(740, 360);
    const [w, h] = [29, 20];
    for (const zoom of ['close', 'whole'] as const) {
      const cam = createCamera(layout, w, h);
      for (const y of [0, h - 1]) {
        const at = tileToScreen(followTile({ ...cam, zoom }, { x: 0, y }, layout, w, h), layout, w, h, { x: 0, y });
        expect(at.y).toBeGreaterThanOrEqual(layout.status.y + layout.status.h);
        expect(at.y + at.tile).toBeLessThanOrEqual(layout.detail.y);
      }
    }
  });
});

describe('a door broken by a thrown grenade', () => {
  it('still stands, open if it was open, until the grenade lands', () => {
    const fx = new Effects();
    const at = { x: 4, y: 4 };
    fx.add([{ type: 'grenade', kind: 'frag', hazards: [], stunned: [], unitId: 'p1', from: { x: 1, y: 4 }, at, hits: [], doorsDestroyed: [{ ...at, open: true }] }], 0);
    expect(fx.heldDoors(LOB_MS - 1)).toMatchObject([{ at, open: true }]);
    expect(fx.heldDoors(LOB_MS)).toEqual([]);
  });

  it('keeps what lies behind it unseen until the grenade lands', () => {
    const state = createMission(MISSIONS[0], 1);
    const thrower = state.units.find((u) => u.side === 'player')!;
    for (let x = 2; x <= 7; x++) state.tiles[5][x] = { kind: 'floor', open: false };
    thrower.pos = { x: 2, y: 5 };
    thrower.facing = 2;
    state.units = [thrower];
    state.items = [{ id: 'i1', kind: 'pistol', pos: { x: 7, y: 5 } }];
    const door = { x: 5, y: 5 };
    const before = state.explored.map((row, y) => row.map((_, x) => y === 5 && x <= door.x));
    state.explored = state.explored.map((row) => row.map(() => true));
    const fx = new Effects();
    fx.add(
      [{ type: 'grenade', kind: 'frag', hazards: [], stunned: [], unitId: thrower.id, from: thrower.pos, at: door, hits: [], doorsDestroyed: [door] }],
      0,
      { explored: before },
    );
    const item = itemImage('pistol').name;
    const drawn = (now: number) => {
      const names: string[] = [];
      const atlas = new Atlas((w, h) => new FakeCanvas(w, h));
      atlas.drawImage = (_c, fig) => { names.push(fig.name); return true; };
      drawGame(ctx, state, createUiState(thrower.id), fx, now, atlas);
      return names.filter((n) => n === item).length;
    };
    expect(drawn(LOB_MS - 1)).toBe(0);
    expect(drawn(LOB_MS)).toBe(1);
  });
});
