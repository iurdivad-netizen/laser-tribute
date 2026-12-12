import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { defaultLoadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { storyGearRules } from '../src/core/world/base';
import { deployed } from '../src/core/world/barracks';
import { advance, attackable, maxHpOf, missionFor, newWorld, resolve, type World } from '../src/core/world/world';
import { parseStory, STORY_SAVE_VERSION } from '../src/storysave';

/** A won fight in which the squad ends on the given HP (by squad index; unlisted are unhurt). */
function fight(w: World, hp: number[]): World {
  const spec = missionFor(w, attackable(w)[0]);
  const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
  const s = createMission(def, spec.seed, deployed(w).roster, defaultLoadout(), 999, w.stash, storyGearRules(w.research.done), spec.enemyLevel);
  s.units.filter((u) => u.side === 'player').forEach((u, i) => { u.hp = hp[i] ?? u.hp; });
  s.status = 'won';
  return resolve(w, spec, s, defaultLoadout(), 0);
}
const withHospital = (done: string[]): World => ({ ...newWorld(1, 'calm'), research: { done, active: null, studied: [] } });
const first = (w: World) => w.soldiers[0];

describe('HP after a mission', () => {
  it('returns a hurt soldier with the HP the fight ended on, and leaves them out of the squad', () => {
    const w = fight(newWorld(1, 'calm'), [20]);
    expect(first(w)).toMatchObject({ status: 'wounded', hp: 20, daysLeft: 10 });
    expect(w.squad).not.toContain(first(w).name);
    expect(w.soldiers[1]).toMatchObject({ status: 'ready', daysLeft: 0 });
    expect(w.soldiers[1].hp).toBeUndefined();
  });

  it.each([[[], 3], [['hospital1'], 10], [['hospital1', 'hospital2'], 15]] as const)('heals with %j at %i HP a day', (done, rate) => {
    const w = advance(fight(withHospital([...done]), [20]), 1);
    expect(first(w).hp).toBe(20 + rate);
    expect(first(w).daysLeft).toBe(Math.ceil((30 - rate) / rate));
  });

  it('is ready again at full HP', () => {
    const w = advance(fight(newWorld(1, 'calm'), [20]), 10);
    expect(first(w)).toEqual({ name: first(w).name, kills: 0, trained: 0, status: 'ready', daysLeft: 0 });
  });

  it('does not stretch a wound when the fight brings a promotion', () => {
    const w = newWorld(1, 'calm');
    const spec = missionFor(w, attackable(w)[0]);
    const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
    const s = createMission(def, spec.seed, deployed(w).roster, defaultLoadout(), 999, w.stash, storyGearRules(w.research.done), spec.enemyLevel);
    const unit = s.units.find((u) => u.side === 'player')!;
    unit.kills = 2;
    unit.hp = unit.maxHp - 1;
    s.status = 'won';
    const after = first(resolve(w, spec, s, defaultLoadout(), 0));
    expect(after).toMatchObject({ status: 'wounded', hp: maxHpOf(after) - 1, daysLeft: 1 });
  });

  it('keeps HP through a save', () => {
    const w = fight(newWorld(1, 'calm'), [20]);
    expect(parseStory(JSON.stringify({ version: STORY_SAVE_VERSION, world: w, loadout: defaultLoadout() }))?.world.soldiers).toEqual(w.soldiers);
  });
});
