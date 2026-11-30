import { describe, expect, it } from 'vitest';
import {
  attachmentPrice, clipPrice, defaultLoadout, fitLoadout, gadgetPrice, throwablePrice, validateLoadout, weaponPrice,
} from '../src/core/loadout';
import { emptyStash } from '../src/core/stash';
import { kitBudget } from '../src/core/world/barracks';
import { storyGearRules } from '../src/core/world/base';
import { newWorld } from '../src/core/world/world';

const fresh = storyGearRules([]);
const all = storyGearRules(['shotgun', 'smg', 'sniper', 'armour', 'scope']);

describe('story prices', () => {
  it('prices the market by durability and research', () => {
    expect(weaponPrice('sniper', all)).toBe(80);
    expect(weaponPrice('sniper', fresh)).toBe(120);
    expect(weaponPrice('rifle', fresh)).toBe(50);
    expect(throwablePrice({ throwable: 'frag' }, fresh)).toBe(8);
    expect(throwablePrice({ throwable: 'smoke' }, fresh)).toBe(15);
    expect(gadgetPrice('medkit', fresh)).toBe(12);
    expect(gadgetPrice('armour', fresh)).toBe(60);
    expect(attachmentPrice('scope', all)).toBe(36);
    expect(clipPrice(fresh)).toBe(5);
  });

  it('makes the pistol free', () => expect(weaponPrice('pistol', fresh)).toBe(0));

  it('applies a discount', () => expect(weaponPrice('sniper', storyGearRules(['sniper'], 0.15))).toBe(68));

  it('leaves campaign prices alone', () => {
    expect(weaponPrice('pistol')).toBe(10);
    expect(clipPrice()).toBe(5);
  });
});

describe('the free fallback kit', () => {
  it('is four pistols without grenades at no credits', () => {
    const kit = fitLoadout(defaultLoadout(), 0, emptyStash(), fresh);
    expect(kit).toEqual(Array(4).fill({ weapon: 'pistol', grenades: 0, clips: 1 }));
    expect(validateLoadout(kit, 0, emptyStash(), fresh)).toBeNull();
  });

  it('gives a broke story a budget of 0, never negative', () => {
    expect(kitBudget({ ...newWorld(1, 'calm'), credits: 0, soldiers: [], squad: [] })).toBe(0);
  });
});
