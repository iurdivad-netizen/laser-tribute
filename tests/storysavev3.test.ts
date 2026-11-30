import { describe, expect, it } from 'vitest';
import { defaultLoadout } from '../src/core/loadout';
import { stashOf, type StashKey } from '../src/core/stash';
import { salePrice } from '../src/core/world/armory';
import { newWorld, type World } from '../src/core/world/world';
import { parseStory } from '../src/storysave';

/** A version 3 story save as the scenes project wrote it: no studied loot and no workshop job. */
function v3(patch: Partial<World> = {}) {
  const { production: _p, research, ...rest } = { ...newWorld(7, 'standard'), ...patch };
  const { studied: _s, ...old } = research;
  return JSON.stringify({ version: 3, world: { ...rest, research: old }, loadout: defaultLoadout() });
}

const v4 = (patch: object = {}) =>
  JSON.stringify({ version: 4, world: { ...newWorld(7, 'standard'), ...patch }, loadout: defaultLoadout() });

describe('the story armory state', () => {
  it('has the sale prices', () => {
    expect(['rifle', 'pistol', 'shotgun', 'smg', 'sniper', 'grenade', 'clip', 'scope'].map((k) => salePrice(k as StashKey)))
      .toEqual([10, 4, 9, 11, 16, 3, 2, 7]);
  });

  it('starts a new story with 2 rifles and no study or job', () => {
    const w = newWorld(1, 'calm');
    expect(w.stash).toEqual(stashOf({ rifle: 2 }));
    expect(w.research.studied).toEqual([]);
    expect(w.production).toBeNull();
  });
});

describe('older story saves', () => {
  it('migrate a version 3 save: 2 more rifles, stored pistols sold, its own scene record kept', () => {
    const w = parseStory(v3({ credits: 10, stash: stashOf({ pistol: 3, rifle: 1 }), seen: ['landing'] }))!.world;
    expect(w.stash).toEqual(stashOf({ rifle: 3 }));
    expect(w.credits).toBe(22);
    expect(w.seen).toEqual(['landing']);
    expect(w.research.studied).toEqual([]);
    expect(w.production).toBeNull();
  });

  it('stay inside the limits of a save when migrated at the limits', () => {
    const w = parseStory(v3({ credits: 999999, stash: stashOf({ pistol: 99, rifle: 99 }) }))!.world;
    expect(w.credits).toBe(999999);
    expect(w.stash.rifle).toBe(99);
  });
});

describe('version 4 story saves', () => {
  it('round-trip studied loot and a workshop job', () => {
    const base = newWorld(7, 'standard');
    const world: World = {
      ...base,
      research: { ...base.research, studied: ['smg'] },
      production: { item: 'sniper', daysLeft: 4 },
    };
    const text = JSON.stringify({ version: 4, world, loadout: defaultLoadout() });
    expect(parseStory(text)?.world).toEqual(world);
  });

  it.each([[{ studied: ['smoke'] }], [{ studied: ['smg', 'smg'] }], [{ studied: 'smg' }], [{}]])(
    'rejects corrupt studied %j',
    (r) => expect(parseStory(v4({ research: { done: [], active: null, ...r } }))).toBeNull(),
  );

  it.each([
    [{ item: 'pistol', daysLeft: 1 }], [{ item: 'medkit', daysLeft: 1 }], [{ item: 'rifle', daysLeft: 0 }],
    [{ item: 'rifle', daysLeft: 3 }], [{}], [undefined],
  ])('rejects corrupt production %j', (production) => expect(parseStory(v4({ production }))).toBeNull());
});
