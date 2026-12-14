import { describe, expect, it } from 'vitest';
import { REMARKS, creatureRemark } from '../src/core/creaturetalk';
import type { GameState, Unit } from '../src/core/types';
import { ORIGINALS } from '../src/core/world/story';
import { corridorRows, makeState } from './helpers';

const make = (patch: Partial<Unit>): GameState => {
  const s = makeState(corridorRows('P....E'));
  s.units[0].facing = 2;
  Object.assign(s.units[1], patch);
  return s;
};
const killedBy = (s: GameState, i: number) => [
  { type: 'shot' as const, unitId: s.units[i].id, targetId: s.units[1].id, mode: 'snap' as const, hit: true, crit: false, damage: 1, from: s.units[i].pos, impact: s.units[1].pos },
  { type: 'died' as const, unitId: s.units[1].id, at: s.units[1].pos },
];

describe('creature remarks', () => {
  it('notes a thing once when first seen, and again when it hatches', () => {
    const s = make({ role: 'egg' });
    const said = new Set<string>();
    expect(REMARKS['seen-egg'].some((l) => creatureRemark(s, [], said)?.endsWith(l))).toBe(true);
    expect(creatureRemark(s, [], said)).toBeNull();
    s.units[1].role = 'broodwarden';
    expect(creatureRemark(s, [], said)).not.toBeNull();
  });

  it('tells a kill from a body found', () => {
    const s = make({ role: 'riftstalker', alive: false });
    const mine = creatureRemark(s, killedBy(s, 0), new Set());
    expect(REMARKS['killed-riftstalker'].some((l) => mine?.endsWith(l))).toBe(true);
    const found = creatureRemark(s, [], new Set());
    expect(REMARKS['found-riftstalker'].some((l) => found?.endsWith(l))).toBe(true);
  });

  it('says nothing of ordinary enemies, or of a sighting on the enemy turn', () => {
    expect(creatureRemark(make({}), [], new Set())).toBeNull();
    const s = make({ role: 'egg' });
    s.turn = 'enemy';
    expect(creatureRemark(s, [], new Set())).toBeNull();
  });

  it('keeps every line short enough for the status bar', () => {
    const name = Math.max(...ORIGINALS.map((n) => n.length));
    for (const l of Object.values(REMARKS).flat()) expect(name + 2 + l.length, l).toBeLessThanOrEqual(44);
  });
});
