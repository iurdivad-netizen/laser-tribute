import { describe, expect, it } from 'vitest';
import { aiNextCommand } from '../src/core/ai';
import { corridorRows, makeState, unit } from './helpers';
import { capitalOpen, newWorld } from '../src/core/world/world';
import { panelAction } from '../src/screens/basepanels';
import { PLANET, planetHit } from '../src/screens/planet';
import { STORY_SAVE_VERSION, parseStory } from '../src/storysave';

const dry = (rows: string[]) => {
  const s = makeState(rows);
  s.turn = 'enemy';
  Object.assign(unit(s, 'e1'), { ammo: 0, clips: 0, facing: 2 });
  return s;
};

describe('a dry enemy', () => {
  it('uses its knife on an adjacent soldier', () => {
    expect(aiNextCommand(dry(corridorRows('EP')))).toEqual({ type: 'Stab', unitId: 'e1', targetId: 'p1' });
  });

  it('leaves a sniper post instead of holding it with an empty rifle', () => {
    const s = dry(corridorRows('E...P'));
    unit(s, 'e1').role = 'sniper';
    expect(aiNextCommand(s)).toEqual({ type: 'Move', unitId: 'e1', to: { x: 2, y: 1 } });
  });
});

it('opens BASE while an attack is pending', () => {
  const { x, y, w, h } = PLANET.base;
  expect(planetHit(x + w / 2, y + h / 2, 0, true)).toEqual({ kind: 'base' });
});

it('does not offer to wait while an attack is pending', () => {
  const w = newWorld(1, 'calm');
  expect(panelAction('wait', w, 0)).toBe('WAIT');
  expect(panelAction('wait', { ...w, assault: { region: 0, day: 1 } }, 0)).toBeNull();
});

it('replays the Citadel announcement for a save that saw it under the old rule', () => {
  const w = newWorld(1, 'calm');
  expect(capitalOpen(w)).toBe(false);
  const text = JSON.stringify({ version: STORY_SAVE_VERSION, world: { ...w, seen: [...w.seen, 'citadel-open'] }, loadout: {} });
  expect(parseStory(text)!.world.seen).not.toContain('citadel-open');
});
