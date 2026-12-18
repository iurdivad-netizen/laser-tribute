import { describe, expect, it } from 'vitest';
import { RESULT, debriefSoldiers, drawResult } from '../src/screens/result';
import { corridorRows, makeState, unit } from './helpers';
import { onText } from '../src/ui/text';

function collect(draw: (ctx: CanvasRenderingContext2D) => void) {
  const runs: { text: string; y: number }[] = [];
  const stop = onText((r) => runs.push(r));
  draw(new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D);
  stop();
  return runs;
}

describe('the squad debrief after a won mission', () => {
  const s = makeState(corridorRows('PP..EE'));
  unit(s, 'p1').kills = 1;
  unit(s, 'p2').alive = false;
  const name = unit(s, 'p1').name;
  const squad = debriefSoldiers(s.units, [`${name} (Corporal)`]);

  it('lists only the soldiers, with their kills, fate and new rank', () => {
    expect(squad.map((x) => [x.alive, x.kills, x.rank])).toEqual([[true, 1, 'Corporal'], [false, 0, undefined]]);
    expect(squad.map((x) => x.hurt)).toEqual([false, false]);
  });

  it('writes each soldier above the Continue button', () => {
    const runs = collect((ctx) => drawResult(ctx, {
      result: { won: true, survivors: 1, squadSize: 2, enemiesKilled: 2, enemyCount: 2, turns: 5 },
      missionName: 'Compound', fallen: [], nextBudget: 215, loot: '1 rifle', promoted: [], squad,
    }));
    const text = runs.map((r) => r.text);
    expect(text).toEqual(expect.arrayContaining(['1 kill', 'PROMOTED', 'Corporal', 'FALLEN']));
    for (const r of runs.filter((x) => !x.text.startsWith('CONTINUE'))) expect(r.y, r.text).toBeLessThan(RESULT.again.y);
  });
});
