import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Controller } from '../src/controller';
import { addToTally } from '../src/core/tally';
import type { GameEvent, Unit } from '../src/core/types';
import { createUiState } from '../src/input/uiState';
import { Effects } from '../src/render/effects';
import { corridorRows, makeState } from './helpers';

const units = [
  { id: 'p1', side: 'player' }, { id: 'p2', side: 'player' }, { id: 'e1', side: 'enemy' },
] as Unit[];
const at = { x: 0, y: 0 };
const shot = (unitId: string, targetId: string, hit: boolean, damage: number): GameEvent =>
  ({ type: 'shot', unitId, targetId, mode: 'snap', hit, crit: false, damage, from: at, impact: at });
const grenade: GameEvent = {
  type: 'grenade', unitId: 'p1', kind: 'frag', at, doorsDestroyed: [], hazards: [], stunned: [],
  hits: [{ unitId: 'p1', damage: 5 }, { unitId: 'p2', damage: 7 }, { unitId: 'e1', damage: 9 }],
};

describe('addToTally', () => {
  it('counts every bullet, and damage taken from shots, stabs, grenades and fire', () => {
    const t = addToTally({}, [
      shot('p1', 'e1', true, 10), shot('p1', 'e1', false, 0), shot('e1', 'p2', true, 4),
      { type: 'stab', unitId: 'e1', targetId: 'p2', hit: true, damage: 3, from: at, at },
      { type: 'burned', unitId: 'p2', damage: 2, at },
    ], units);
    expect(t.p1).toMatchObject({ shots: 2, hits: 1 });
    expect(t.p2.damageTaken).toBe(9);
    expect(t.e1).toMatchObject({ shots: 1, hits: 1, damageTaken: 10 });
  });

  it('records squadmates hurt by a grenade once, never the thrower or the enemy, and leaves its input alone', () => {
    const first = addToTally({}, [grenade], units);
    const second = addToTally(first, [grenade], units);
    expect(second.p1.hurt).toEqual(['p2']);
    expect(second.p1.damageTaken).toBe(10);
    expect(first.p1.damageTaken).toBe(5);
  });
});

describe('the controller tally', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts the shots of the mission being played', () => {
    const c = new Controller(makeState(corridorRows('P...E')), createUiState('p1'), new Effects());
    expect(c.run({ type: 'SnapShot', unitId: 'p1', targetId: 'e1' })).toBe(true);
    expect(c.tally.p1.shots).toBe(1);
  });
});
