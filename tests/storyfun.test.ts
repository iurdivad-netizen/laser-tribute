import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/core/apply';
import { parseMap } from '../src/core/mission';
import { alliedDiscount } from '../src/core/world/armory';
import { CAPITAL_REGIONS, REGIONS } from '../src/core/world/planet';
import { counterattack, healRate, incomePerDay, newWorld, researchOff, type World } from '../src/core/world/world';

const holding = (...ids: number[]): World => {
  const w = newWorld(1, 'calm');
  return { ...w, regions: w.regions.map((r, i) => (ids.includes(i) ? { ...r, holder: 'player' as const } : r)) };
};

describe('what a region is worth', () => {
  it('gives every enemy region but the capital a reward', () => {
    expect(REGIONS.filter((r) => r.reward).map((r) => r.id)).toEqual(REGIONS.filter((r) => r.kind === 'enemy' && r.id !== 25).map((r) => r.id));
    expect(CAPITAL_REGIONS).toBe(8);
  });

  it('pays, discounts, heals and cheapens research while held', () => {
    const start = holding();
    expect(incomePerDay(holding(1)) - incomePerDay(start)).toBe(4 + 3); // the region's own rate, plus the reward
    expect(alliedDiscount(holding(4))).toBe(0.03);
    expect(healRate(holding(2))).toBe(healRate(start) + 2);
    expect(researchOff(holding(12))).toBe(0.1);
    expect(researchOff(holding(12, 13, 18, 19))).toBe(0.4);
  });

  it('adds market regions on top of a full ally discount', () => {
    const w = holding(4);
    const allied = { ...w, regions: w.regions.map((r, i) => (REGIONS[i].kind === 'neutral' ? { ...r, holder: 'allied' as const } : r)) };
    expect(alliedDiscount(allied)).toBe(0.18);
  });

  it('works the healing days out again when a clinic region is lost', () => {
    const w = holding(2);
    w.soldiers[3] = { ...w.soldiers[3], status: 'wounded', hp: 15, daysLeft: 7 };
    const after = counterattack(w, 0); // region 2 is the only one held that touches enemy ground, besides the landing zone
    const rate = healRate(after);
    expect(after.soldiers[3].daysLeft).toBe(Math.ceil((50 - 15) / rate));
  });
});

describe('the last enemies', () => {
  const rows = ['##########', '#PPPP#..E#', '#....#..E#', '#....#..E#', '##########'];
  const scanned = (enemies: number, mopUp: boolean) => {
    const s = parseMap(rows);
    s.units = s.units.filter((u) => u.side === 'player' || Number(u.id.slice(1)) <= enemies);
    s.mopUp = mopUp;
    const r = applyCommand(s, { type: 'Turn', unitId: 'p1', facing: 4 });
    if (!r.ok) throw new Error(r.reason);
    return r.state.scanned.length;
  };

  it('shows two or fewer on the map, only in story fights', () => {
    expect([scanned(3, true), scanned(2, true), scanned(2, false)]).toEqual([0, 2, 0]);
  });
});
