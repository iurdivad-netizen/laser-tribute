import { describe, expect, it } from 'vitest';
import { corpseLook } from '../src/art/corpse';
import { soldierFigure, unitFigure } from '../src/art/figure';
import type { Facing } from '../src/core/types';
import { ORIGINALS } from '../src/core/world/story';
import { corridorRows, makeState } from './helpers';

const VIEWS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const OWN = ORIGINALS.map((n) => n.toLowerCase() as Lowercase<typeof n>);

describe('figures of the four original soldiers', () => {
  it('give each original a body of their own in every view, unlike the squad and each other', () => {
    for (const view of VIEWS) {
      const bodies = ['squad' as const, ...OWN].map((side) => soldierFigure(side, view, 'rifle').pixels.join('|'));
      expect(new Set(bodies).size, `${view}`).toBe(OWN.length + 1);
    }
  });

  it('are picked by the name of a squad soldier, and never for an enemy or a hire', () => {
    ORIGINALS.forEach((name, i) => {
      expect(unitFigure('player', 4 as Facing, 'rifle', undefined, name).figure.name).toBe(`${OWN[i]}_rifle_s`);
      expect(unitFigure('enemy', 4 as Facing, 'rifle', undefined, name).figure.name).toBe('enemy_rifle_s');
    });
    expect(unitFigure('player', 4 as Facing, 'rifle', undefined, 'Eriksen').figure.name).toMatch(/^squad_\d+_rifle_s$/);
    expect(unitFigure('player', 4 as Facing, 'rifle').figure.name).toBe('squad_rifle_s');
  });

  it('are what lies on the floor when an original dies', () => {
    const s = makeState(corridorRows('..P..'));
    const u = s.units[0];
    u.alive = false;
    u.name = 'Brandt';
    s.explored = s.explored.map((row) => row.map(() => true));
    expect(corpseLook(s, u).image.name).toMatch(/^corpse_brandt_(left|right)\d$/);
  });
});
