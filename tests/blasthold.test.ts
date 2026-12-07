import { describe, expect, it } from 'vitest';
import { Atlas, type CanvasLike } from '../src/art/atlas';
import { corpseLook } from '../src/art/corpse';
import { createMission, MISSIONS } from '../src/core/missions';
import { createUiState } from '../src/input/uiState';
import { Effects, LOB_MS } from '../src/render/effects';
import { drawGame } from '../src/render/renderer';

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
