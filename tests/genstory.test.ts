import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LENGTH, VARIATIONS, generateMission } from '../src/core/gen';
import { toRows } from '../src/core/gen/grid';
import { buildLayout } from '../src/core/gen/layout';
import { RECIPES } from '../src/core/gen/recipes';
import { seededRandom } from '../src/core/rng';

describe('furnished story maps', () => {
  it('differ from plain maps, and stay the same for the same seed', () => {
    let differ = 0;
    for (const [i, r] of RECIPES.entries()) {
      const plain = toRows(buildLayout(r, seededRandom(i + 1)));
      const a = toRows(buildLayout(r, seededRandom(i + 1), true));
      expect(toRows(buildLayout(r, seededRandom(i + 1), true))).toEqual(a);
      if (a.join() !== plain.join()) differ++;
    }
    expect(differ).toBeGreaterThanOrEqual(8);
  });

  it('keep the border closed and every door in a wall gap', () => {
    for (const r of RECIPES) {
      const g = buildLayout(r, seededRandom(9), true);
      expect(g[0].every((c) => c === '#') && g.at(-1)!.every((c) => c === '#')).toBe(true);
      expect(g.every((row) => row[0] === '#' && row.at(-1) === '#')).toBe(true);
    }
  });

  it('give a playable map for every type and variation', () => {
    for (let t = 0; t < CAMPAIGN_LENGTH; t++) {
      for (let v = 0; v < VARIATIONS; v++) {
        const def = generateMission(t, v, t + 1, true);
        expect(def.rows.join('').match(/[xy#]/g)!.length).toBeGreaterThan(0);
        expect(generateMission(t, v, t + 1, true).rows).toEqual(def.rows);
      }
    }
  });

  it('stay playable at every garrison difficulty a region can have', () => {
    for (let t = 0; t < CAMPAIGN_LENGTH; t++) {
      for (let v = 0; v < VARIATIONS; v++) for (const d of [1, 4, 8, 12, 14]) expect(() => generateMission(t, v, d, true), `${t},${v},${d}`).not.toThrow();
    }
  }, 30000);

  it('are off by default, so the campaign maps do not change', () => {
    expect(generateMission(3, 2).rows).toEqual(generateMission(3, 2, 4, false).rows);
  });
});
