import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { runEnemyTurn } from '../src/core/ai';
import { applyCommand } from '../src/core/apply';
import { createMission } from '../src/core/missions';
import { HOLD_TURNS } from '../src/core/objectives';
import type { GameState } from '../src/core/types';
import { REGIONS, START_REGION, missionDifficulty } from '../src/core/world/planet';
import { advance, defenseFor, leaveToGarrison, newWorld, resolve, wait, type Holder, type World } from '../src/core/world/world';
import { defaultLoadout } from '../src/core/loadout';
import { parseStory, STORY_SAVE_VERSION } from '../src/storysave';

const hold = (w: World, ids: number[], holder: Holder = 'player'): World => ({
  ...w,
  regions: w.regions.map((r, i) => (ids.includes(i) ? { ...r, holder } : { ...r })),
});
const attacked = () => advance(hold(newWorld(1, 'pressure'), [1]), 15);
const fight = (status: 'won' | 'lost') => ({ status, units: [], items: [] }) as unknown as GameState;
const parse = (world: World) => parseStory(JSON.stringify({ version: STORY_SAVE_VERSION, world, loadout: defaultLoadout() }));

describe('a counterattack the squad can answer', () => {
  it('waits for an answer on the 15th day instead of rolling', () => {
    const w = attacked();
    expect(w.assault).toEqual({ region: expect.any(Number), day: 15 });
    expect(w.regions[w.assault!.region].holder).toBe('player');
  });

  it('is settled by the garrison when left to it, or when the next one comes', () => {
    expect(leaveToGarrison(attacked()).assault).toBeUndefined();
    expect(advance(attacked(), 15).assault?.day ?? 30).toBe(30);
  });

  it('keeps the region on a won defence and gives it up on a lost one, with no days passing', () => {
    const w = attacked();
    const spec = defenseFor(w);
    const won = resolve(w, spec, fight('won'), defaultLoadout(), 0);
    expect([won.day, won.assault, won.regions[spec.region].holder]).toEqual([15, undefined, 'player']);
    const lost = resolve(w, spec, fight('lost'), defaultLoadout(), 0);
    expect([lost.day, lost.assault, lost.regions[spec.region].holder]).toEqual([15, undefined, 'enemy']);
  });

  it('survives a save, and a save naming a region that cannot be attacked is refused', () => {
    const w = attacked();
    expect(parse(w)?.world.assault).toEqual(w.assault);
    expect(parse({ ...w, assault: { region: START_REGION + 3, day: 15 } })).toBeNull();
  });

  it('sends the attackers at the squad, through doors', () => {
    const w = attacked();
    const spec = defenseFor(w);
    let s = createMission(generateMission(spec.type, spec.variation, spec.difficulty, true), spec.seed);
    s.assault = true;
    const near = () => Math.min(...s.units.filter((u) => u.side === 'enemy').map((e) =>
      Math.min(...s.units.filter((u) => u.side === 'player').map((p) => Math.abs(p.pos.x - e.pos.x) + Math.abs(p.pos.y - e.pos.y)))));
    const before = near();
    for (let turn = 0; turn < HOLD_TURNS && s.status === 'playing'; turn++) {
      const ended = applyCommand(s, { type: 'EndTurn' });
      if (!ended.ok) break;
      s = runEnemyTurn(ended.state).state;
    }
    // the attackers may already have got there and killed the squad
    expect(s.status === 'lost' || near() < before / 2, `${s.status}, ${near()} of ${before}`).toBe(true);
  });

  it('does not let time pass while an attack is waiting', () => {
    expect(() => wait(attacked(), 1)).toThrow('answer the attack first');
  });

  it('moves a sniper up with the rest', () => {
    const w = attacked();
    const spec = defenseFor(w);
    const s = createMission(generateMission(spec.type, spec.variation, spec.difficulty, true), spec.seed);
    s.assault = true;
    for (const u of s.units) if (u.side === 'enemy') u.role = 'sniper';
    const ended = applyCommand(s, { type: 'EndTurn' });
    if (!ended.ok) throw new Error('could not end the turn');
    const after = runEnemyTurn(ended.state).state;
    expect(after.units.map((u) => u.pos)).not.toEqual(s.units.map((u) => u.pos));
  });

  it('has a map for every garrison that can come at every region', () => {
    for (const r of REGIONS) {
      if (r.kind !== 'start' && r.kind !== 'enemy') continue;
      for (const l of r.links) {
        const from = REGIONS[l];
        if (from.kind !== 'enemy' && from.kind !== 'start') continue;
        for (let n = from.garrison; n <= from.garrison + 5; n++) {
          if (n < 1) continue;
          expect(() => generateMission(r.type, r.variation, missionDifficulty(r, n), true), `${r.name} ${n}`).not.toThrow();
        }
      }
    }
  });
});
