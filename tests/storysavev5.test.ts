import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { defaultLoadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { storyGearRules } from '../src/core/world/base';
import { deployed } from '../src/core/world/barracks';
import { attackable, missionFor, newWorld, resolve } from '../src/core/world/world';
import { STORY_SAVE_VERSION, parseStory } from '../src/storysave';

const load = (version: number, patch: object = {}) =>
  parseStory(JSON.stringify({ version, world: { ...newWorld(7, 'standard'), ...patch }, loadout: defaultLoadout() }));

describe('version 5 story saves', () => {
  it('starts empty and round-trips', () => {
    expect(STORY_SAVE_VERSION).toBe(5);
    expect(newWorld(1, 'calm')).toMatchObject({ heard: [], streak: 0 });
    expect(load(5, { heard: ['any-1', 'whiff-1'], streak: -2 })!.world)
      .toMatchObject({ heard: ['any-1', 'whiff-1'], streak: -2 });
  });

  it('loads version 4 with defaults', () => {
    const { heard: _h, streak: _s, ...old } = newWorld(7, 'standard');
    const text = JSON.stringify({ version: 4, world: old, loadout: defaultLoadout() });
    expect(parseStory(text)!.world).toMatchObject({ heard: [], streak: 0 });
  });

  it('drops unknown and repeated ids', () => {
    expect(load(5, { heard: ['gone-9', 'any-1', 'any-1'] })!.world.heard).toEqual(['any-1']);
  });

  it.each([[{ heard: 'any-1' }], [{ heard: [1] }], [{ heard: undefined }], [{ streak: 1.5 }], [{ streak: '1' }]])(
    'rejects %j', (patch) => expect(load(5, patch)).toBeNull(),
  );
});

describe('the streak', () => {
  it.each([[0, true, 1], [2, true, 3], [-3, true, 1], [0, false, -1], [-2, false, -3], [4, false, -1]])(
    '%i after a fight with won=%s becomes %i', (before, won, after) => {
      const w = { ...newWorld(1, 'calm'), streak: before };
      const spec = missionFor(w, attackable(w)[0]);
      const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
      const s = createMission(
        def, spec.seed, deployed(w).roster, defaultLoadout(), 999, w.stash, storyGearRules(w.research.done), spec.enemyLevel,
      );
      s.status = won ? 'won' : 'lost';
      if (!won) for (const u of s.units) if (u.side === 'player') u.alive = false;
      expect(resolve(w, spec, s, defaultLoadout(), 0).streak).toBe(after);
      expect(w.streak).toBe(before);
    },
  );
});
