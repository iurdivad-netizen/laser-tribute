import { describe, expect, it } from 'vitest';
import { stashOf } from '../src/core/stash';
import { alliedDiscount, marketPrice, salePrice, storyRulesOf } from '../src/core/world/armory';
import { buildingInfo } from '../src/core/world/buildinginfo';
import { advance, incomePerDay, newWorld, wagesPerDay, type World } from '../src/core/world/world';
import { buildingStatus } from '../src/screens/base';
import { drawPanel, panelRows, type PanelId } from '../src/screens/basepanels';
import { onText } from '../src/ui/text';

const fresh = () => newWorld(1, 'calm');
const withSoldiers = (n: number): World => ({
  ...fresh(),
  soldiers: Array.from({ length: n }, (_, i) => ({ name: `S${i}`, kills: 0, trained: 0, status: 'ready' as const, daysLeft: 0 })),
});
/** `held` regions are the player's, `allies` more are allied, and every other region is the enemy's. */
const withRegions = (w: World, held: number, allies: number): World => ({
  ...w,
  regions: w.regions.map((r, i) => ({ ...r, holder: i < held ? 'player' as const : i < held + allies ? 'allied' as const : 'enemy' as const })),
});
const withAllies = (n: number) => withRegions(fresh(), 1, n);
const info = (id: PanelId, w: World): string => {
  const out: string[] = [];
  const stop = onText((r) => out.push(r.text));
  drawPanel(new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D, id, w, null, 0, '');
  stop();
  return out.join(' | ');
};

describe('wages', () => {
  it('charges soldiers beyond four', () => {
    expect(wagesPerDay(fresh())).toBe(0);
    expect(wagesPerDay(withSoldiers(3))).toBe(0);
    expect(wagesPerDay(withSoldiers(6))).toBe(4);
  });

  it('takes wages from the day and never goes below zero', () => {
    const broke = (credits: number, held: number): World => ({ ...withRegions(withSoldiers(6), held, 0), credits });
    expect(advance(broke(3, 0), 1).credits).toBe(0);
    expect(advance(broke(0, 1), 1).credits).toBe(0);
    expect(advance(broke(10, 1), 1).credits).toBe(10);
    expect(advance(broke(10, 0), 3).credits).toBe(0);
  });

  it('never carries credits past the most a save can hold', () => {
    expect(advance({ ...fresh(), credits: 999999 }, 3).credits).toBe(999999);
    const full: World = { ...fresh(), credits: 999999, stash: stashOf({ rifle: 8 }), production: { item: 'rifle', daysLeft: 1 } };
    expect(advance(full, 1).credits).toBe(999999);
  });

  it('shows net income on WAIT, the camp and the barracks', () => {
    const w = withRegions(withSoldiers(6), 1, 0);
    expect(incomePerDay(w)).toBe(4);
    expect(panelRows('wait', w).map((r) => r.detail)).toEqual(['INCOME +0', 'INCOME +0']);
    expect(panelRows('wait', withRegions(withSoldiers(5), 1, 0))[1].detail).toBe('INCOME +6');
    expect(panelRows('wait', withRegions(withSoldiers(6), 0, 0))[1].detail).toBe('INCOME +0');
    expect(buildingStatus(w, 'wait')[1]).toBe('INCOME 0 A DAY');
    expect(info('barracks', w)).toContain('WAGES 4/DAY');
    expect(info('barracks', fresh())).not.toContain('WAGES');
    expect(buildingInfo('wait', w).lines.join(' ')).toContain('now 0 credits a day after wages');
    expect(buildingInfo('barracks', w).lines.join(' ')).toContain('beyond 4 is paid 2 credits a day');
  });
});

describe('the allied discount', () => {
  it('discounts the market by allies, at most 15%', () => {
    expect([0, 1, 5, 7].map((n) => alliedDiscount(withAllies(n)))).toEqual([0, 0.03, 0.15, 0.15]);
    expect(marketPrice(withAllies(3), 'sniper')).toBe(109); // 40 * 3 * 0.91 = 109.2, not researched
    expect(storyRulesOf(withAllies(3)).market!.discount).toBe(0.09);
    expect(salePrice('sniper')).toBe(16);
  });

  it('shows on the BUY view and in the armory info', () => {
    expect(info('market', withAllies(3))).toContain('ALLIES -9%');
    expect(info('market', withAllies(0))).not.toContain('ALLIES');
    expect(info('stock', withAllies(3))).not.toContain('ALLIES');
    expect(buildingInfo('market', fresh()).lines.join(' ')).toContain('allied region cuts market prices 3%, up to 15%');
  });
});
