import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/core/apply';
import { generateMission } from '../src/core/gen';
import { createMission } from '../src/core/missions';
import { setObjective } from '../src/core/objectives';
import { summarize } from '../src/core/result';
import type { GameState } from '../src/core/types';
import { REGIONS, missionDifficulty } from '../src/core/world/planet';

const fight = (id = 6): GameState => {
  const r = REGIONS[id];
  const s = createMission(generateMission(r.type, r.variation, missionDifficulty(r, r.garrison), true), 3);
  s.mopUp = true;
  return s;
};
const endTurn = (s: GameState): GameState => {
  const r = applyCommand(s, { type: 'EndTurn' });
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

describe('mission objectives', () => {
  it('has room for a generator on every sabotage map, shows it, and wins when it is wrecked', () => {
    for (const r of REGIONS.filter((x) => x.objective === 'sabotage')) {
      const s = fight(r.id);
      setObjective(s, 'sabotage');
      const generator = s.units.find((u) => u.role === 'generator')!;
      expect(generator, r.name).toBeDefined();
      expect(s.scanned).toContainEqual(generator.pos);
      expect(summarize(s).enemyCount).toBe(r.garrison);
      expect(endTurn(s).status).toBe('playing');
      generator.alive = false;
      expect(endTurn(s).status).toBe('won');
    }
  });

  it('has room for the generator or the prisoner at every garrison the region can have', () => {
    for (const r of REGIONS.filter((x) => x.objective === 'sabotage' || x.objective === 'rescue')) {
      for (let n = 1; n <= r.maxGarrison; n++) {
        const s = createMission(generateMission(r.type, r.variation, missionDifficulty(r, n), true), 3);
        setObjective(s, r.objective!);
        expect(s.objective?.kind, `${r.name} with ${n}`).toBe(r.objective);
      }
    }
  });

  it('wins when every soldier is dead and the generator still stands', () => {
    const s = fight(6);
    setObjective(s, 'sabotage');
    for (const u of s.units) if (u.side === 'enemy' && u.role !== 'generator') u.alive = false;
    expect(endTurn(s).status).toBe('won');
  });

  it('wins when the officer dies, with the rest still standing', () => {
    const s = fight(4);
    setObjective(s, 'officer');
    const officer = s.units.find((u) => u.id === (s.objective as { target: string }).target)!;
    expect(officer.role).toBe('officer');
    officer.alive = false;
    expect(endTurn(s).status).toBe('won');
  });

  it('wins a defence by lasting eight turns', () => {
    let s = fight(1);
    setObjective(s, 'hold');
    s.turnNumber = 8;
    s = endTurn(s);
    expect(s.status).toBe('playing');
    expect(endTurn(s).status).toBe('won');
  });
});
