import { describe, expect, it } from 'vitest';
import { RECIPES, generateMission } from '../src/core/gen';
import { createMission } from '../src/core/missions';
import { canAttack, canVisit, newWorld, type World } from '../src/core/world/world';
import {
  CAPITAL_GATES, CAPITAL_REGION, CAPITAL_UNLOCK, PLANET_VERSION, REGIONS, START_REGION, missionDifficulty,
} from '../src/core/world/planet';

describe('planet data', () => {
  it('gives Corvid Station the map that tested best, not the one its id would pick', () => {
    expect(REGIONS[18]).toMatchObject({ name: 'Corvid Station', variation: 3 });
  });

  it('has 30 regions whose id is their index', () => {
    expect(REGIONS.length).toBe(30);
    expect(REGIONS.every((r, i) => r.id === i)).toBe(true);
    expect(PLANET_VERSION).toBe(1);
  });

  it('splits into 1 start, 17 enemy, 6 neutral and 6 wild regions', () => {
    const count = (k: string) => REGIONS.filter((r) => r.kind === k).length;
    expect([count('start'), count('enemy'), count('neutral'), count('wild')]).toEqual([1, 17, 6, 6]);
    expect(REGIONS[START_REGION].kind).toBe('start');
  });

  it('has symmetric links in range, no self-links, and one connected graph', () => {
    for (const r of REGIONS) {
      for (const l of r.links) {
        expect(l).not.toBe(r.id);
        expect(REGIONS[l]).toBeDefined();
        expect(REGIONS[l].links).toContain(r.id);
      }
      expect(new Set(r.links).size).toBe(r.links.length);
    }
    const seen = new Set<number>([START_REGION]);
    const queue = [START_REGION];
    while (queue.length) for (const l of REGIONS[queue.shift()!].links) if (!seen.has(l)) { seen.add(l); queue.push(l); }
    expect(seen.size).toBe(30);
  });

  it('crosses every square of the grid with one diagonal path', () => {
    // ids 0 to 24 are a 5 by 5 grid, row by row from the bottom of the map
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const a = row * 5 + col;
      const diagonals = [[a, a + 6], [a + 1, a + 5]].filter(([from, to]) => REGIONS[from].links.includes(to));
      expect(diagonals, `square at row ${row}, column ${col}`).toHaveLength(1);
    }
  });

  it('never lets two paths cross', () => {
    const side = (a: number, b: number, c: number) => Math.sign(
      (REGIONS[b].x - REGIONS[a].x) * (REGIONS[c].y - REGIONS[a].y) - (REGIONS[b].y - REGIONS[a].y) * (REGIONS[c].x - REGIONS[a].x),
    );
    const paths = REGIONS.flatMap((r) => r.links.filter((l) => l > r.id).map((l) => [r.id, l]));
    const crossed = paths.flatMap(([a, b], i) => paths.slice(i + 1)
      .filter(([c, d]) => new Set([a, b, c, d]).size === 4 && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0)
      .map(([c, d]) => `${a}-${b} x ${c}-${d}`));
    expect(crossed).toEqual([]);
  });

  it('keeps the same three gates around the capital', () => {
    expect(CAPITAL_GATES).toEqual([22, 23, 24]);
  });

  it('puts a type 9 citadel capital behind at least three gates', () => {
    const cap = REGIONS[CAPITAL_REGION];
    expect(cap.kind).toBe('enemy');
    expect(cap.type).toBe(9);
    expect(CAPITAL_GATES.length).toBeGreaterThanOrEqual(3);
    expect(CAPITAL_GATES).not.toContain(START_REGION);
    expect(CAPITAL_UNLOCK).toBe(2);
  });

  it('keeps regions on the map and far enough apart for a finger', () => {
    for (const r of REGIONS) {
      expect(r.x).toBeGreaterThanOrEqual(12);
      expect(r.x).toBeLessThanOrEqual(318);
      expect(r.y).toBeGreaterThanOrEqual(12);
      expect(r.y).toBeLessThanOrEqual(360);
      expect(r.name.length).toBeGreaterThan(0);
    }
    expect(new Set(REGIONS.map((r) => r.name)).size).toBe(30);
    for (const a of REGIONS) for (const b of REGIONS) {
      if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(26);
    }
  });

  it('gives fightable regions a base garrison, a cap, and a legal map', () => {
    for (const r of REGIONS.filter((x) => x.kind === 'enemy' || x.kind === 'start')) {
      expect(r.garrison).toBe(RECIPES[r.type].enemies);
      expect(r.maxGarrison).toBe(r.garrison + 5);
      expect(r.variation).toBeGreaterThanOrEqual(0);
      expect(r.variation).toBeLessThanOrEqual(4);
    }
    for (const r of REGIONS.filter((x) => x.kind === 'neutral' || x.kind === 'wild')) {
      expect([r.type, r.variation, r.garrison, r.maxGarrison]).toEqual([0, 0, 0, 0]);
    }
  });

  it('generates every fightable region at its maximum garrison', () => {
    for (const r of REGIONS.filter((x) => x.kind === 'enemy' || x.kind === 'start')) {
      const def = generateMission(r.type, r.variation, missionDifficulty(r, r.maxGarrison));
      const s = createMission(def, 1);
      expect(s.units.filter((u) => u.side === 'enemy').length).toBeGreaterThanOrEqual(r.maxGarrison);
    }
  });

  it('keeps the opening easy', () => {
    for (const l of REGIONS[START_REGION].links) expect(REGIONS[l].type).toBeLessThanOrEqual(2);
  });

  it('maps garrison to the generator difficulty', () => {
    const r = REGIONS[REGIONS[START_REGION].links.find((l) => REGIONS[l].kind === 'enemy')!];
    expect(missionDifficulty(r, r.garrison)).toBe(r.type + 1);
    expect(missionDifficulty(r, r.garrison + 2)).toBe(r.type + 3);
  });

  it('lets a player who takes and visits everything reach all 30 regions', () => {
    let w: World = newWorld(1, 'calm');
    const touched = new Set<number>([START_REGION]);
    for (let pass = 0; pass < 40; pass++) {
      for (const r of REGIONS) {
        if (touched.has(r.id)) continue;
        if (canAttack(w, r.id)) {
          w = { ...w, regions: w.regions.map((x, i) => (i === r.id ? { ...x, holder: 'player' } : x)) };
          touched.add(r.id);
        } else if (canVisit(w, r.id)) {
          const neutral = w.regions[r.id].holder === 'neutral';
          w = { ...w, regions: w.regions.map((x, i) => (i === r.id ? { ...x, holder: neutral ? 'allied' : x.holder, visited: true } : x)) };
          touched.add(r.id);
        }
      }
    }
    expect(REGIONS.filter((r) => !touched.has(r.id)).map((r) => r.name)).toEqual([]);
  });
});
