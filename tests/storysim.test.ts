import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { createMission } from '../src/core/missions';
import type { GameState } from '../src/core/types';
import { DIFFICULTY_IDS } from '../src/core/world/difficulty';
import { storyGearRules } from '../src/core/world/base';
import { deployed, STORY_KIT_BUDGET } from '../src/core/world/barracks';
import { bedCount } from '../src/core/world/base';
import { newWorld, type World } from '../src/core/world/world';
import { runStory, type PlayMission } from '../src/sim/story';

/** A "fight" that is decided by the stub: builds the real state, then sets the outcome and who died. */
const stub = (status: 'won' | 'lost', dead: number[] = []): PlayMission => (spec, world, loadout) => {
  const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
  const s: GameState = createMission(
    def, spec.seed, deployed(world).roster, loadout, STORY_KIT_BUDGET, world.stash, storyGearRules(world.research.done), spec.enemyLevel,
  );
  if (status === 'lost') for (const u of s.units) if (u.side === 'player') u.alive = false;
  s.units.filter((u) => u.side === 'player').forEach((u, i) => { if (dead.includes(i)) u.alive = false; });
  s.status = status;
  return s;
};

describe('runStory with a fixed outcome', () => {
  it('takes the capital on every difficulty when every fight is won', () => {
    for (const difficulty of DIFFICULTY_IDS) {
      for (let seed = 1; seed <= 3; seed++) {
        const run = runStory(seed, difficulty, stub('won'));
        expect(run.status, `${difficulty} seed ${seed}`).toBe('won');
        expect(run.steps).toBeLessThanOrEqual(300);
        expect(run.losses).toBe(0);
        expect(run.held).toBeGreaterThan(0);
      }
    }
  }, 60_000);

  it('researches while winning', () => {
    const run = runStory(1, 'calm', stub('won'));
    expect(run.researched).toBeGreaterThanOrEqual(1);
    expect(run.final.research.done.length).toBe(run.researched);
  });

  it('reports what the run earned', () => {
    const run = runStory(1, 'calm', stub('won'), 30);
    expect(run.earned.pay).toBeGreaterThan(0);
    expect(run.earned.income).toBeGreaterThan(0);
    expect(run.earned.bounty).toBe(0); // the stubbed fights kill nobody
    expect(run.earned.sales).toBeGreaterThanOrEqual(0);
    expect(runStory(1, 'calm', stub('lost'), 10).earned.pay).toBe(0);
  });

  it('buys gear in the market before its first fight and takes its rifles from the armory', () => {
    const kits: { stash: World['stash']; rifles: number }[] = [];
    runStory(1, 'calm', (spec, world, loadout) => {
      kits.push({ stash: world.stash, rifles: loadout.filter((s) => s.weapon === 'rifle').length });
      return stub('won')(spec, world, loadout);
    }, 1);
    const start = newWorld(1, 'calm').stash;
    expect((['rifle', 'clip', 'grenade', 'medkit'] as const).some((k) => kits[0].stash[k] > start[k])).toBe(true);
    expect(kits[0].rifles).toBe(Math.min(4, kits[0].stash.rifle)); // every rifle in the armory goes out
  });

  it('goes into fights having built rifles when short and sold weapons beyond four', () => {
    const seen: World[] = [];
    const watch = (play: PlayMission): PlayMission => (spec, world, loadout) => {
      seen.push(world);
      return play(spec, world, loadout);
    };
    // wins until it is rich, then loses: the rifles go while the credits stay
    runStory(1, 'calm', watch((spec, world, loadout) => stub(world.credits > 500 ? 'lost' : 'won')(spec, world, loadout)));
    expect(seen.some((w) => w.production?.item === 'rifle')).toBe(true);
    for (const w of seen) {
      for (const key of ['rifle', 'shotgun', 'smg', 'sniper'] as const) expect(w.stash[key], key).toBeLessThanOrEqual(4);
    }
  }, 60_000);

  it('hires replacements while winning and losing a soldier each time, and still takes the capital', () => {
    const run = runStory(1, 'calm', stub('won', [0]));
    expect(run.hired).toBeGreaterThanOrEqual(1);
    expect(run.status).toBe('won');
    expect(run.final.soldiers.length).toBeLessThanOrEqual(bedCount(run.final.research.done));
  });

  it('stays bounded and active on CALM when every fight is lost, and keeps the barracks sane', () => {
    const run = runStory(1, 'calm', stub('lost'), 40);
    expect(run.status).toBe('active');
    expect(run.steps).toBe(40);
    expect(run.losses).toBe(40);
    expect(run.final.soldiers.length).toBeLessThanOrEqual(bedCount(run.final.research.done));
    expect(run.final.credits).toBeGreaterThanOrEqual(0);
    expect(new Set(run.final.soldiers.map((x) => x.name)).size).toBe(run.final.soldiers.length);
  });

  it('stays bounded on PRESSURE when every fight is lost, and may end in defeat', () => {
    const run = runStory(2, 'pressure', stub('lost'), 60);
    expect(run.steps).toBeLessThanOrEqual(60);
    expect(['active', 'lost']).toContain(run.status);
  });
});
