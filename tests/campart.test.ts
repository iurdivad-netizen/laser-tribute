import { describe, expect, it } from 'vitest';
import { newWorld, type World } from '../src/core/world/world';
import { CAMP_ART_IDS, CAMP_SPRITE_IDS, SPRITE_SIZE, campImage, campLook, type CampSpriteId } from '../src/screens/campart';
import type { BuildingId } from '../src/screens/base';

const fresh = () => newWorld(1, 'calm');
const researched = (done: string[], active: World['research']['active'] = null): World => ({ ...fresh(), research: { done, active, studied: [] } });
const withSoldier = (w: World, status: 'training' | 'wounded', daysLeft = 2): World => ({
  ...w, soldiers: w.soldiers.map((s, i) => (i === 0 ? { ...s, status, daysLeft } : s)),
});
const IDS: BuildingId[] = ['lab', 'barracks', 'market', 'training', 'hospital', 'wait', 'planet'];

describe('campLook', () => {
  it('shows plots and an idle lab on a new world', () => {
    expect(campLook(fresh())).toEqual({
      lab: 'lab_idle', barracks: 'barracks', market: 'market', training: 'training_plot', hospital: 'hospital_plot', wait: null, planet: null,
    });
  });

  it('shows the built facilities and a busy lab', () => {
    const built = campLook(researched(['training1', 'hospital1']));
    expect(built.training).toBe('training_built');
    expect(built.hospital).toBe('hospital_built');
    expect(campLook(researched([], { node: 'shotgun', daysLeft: 3 })).lab).toBe('lab_busy');
  });

  it('shows a soldier training and a wounded one', () => {
    const done = ['training1', 'hospital1'];
    expect(campLook(withSoldier(researched(done), 'training')).training).toBe('training_busy');
    expect(campLook(withSoldier(researched(done), 'wounded')).hospital).toBe('hospital_busy');
  });

  it('keeps a plot while the facility is not built, whoever is training or wounded', () => {
    expect(campLook(withSoldier(fresh(), 'training')).training).toBe('training_plot');
    expect(campLook(withSoldier(fresh(), 'wounded')).hospital).toBe('hospital_plot');
  });

  it('gives a sprite or null for every combination', () => {
    const dones = [[], ['training1'], ['hospital1'], ['training1', 'hospital1']];
    const actives = [null, { node: 'shotgun', daysLeft: 3 }];
    for (const done of dones) for (const active of actives) {
      for (const w of [researched(done, active), withSoldier(researched(done, active), 'training'), withSoldier(researched(done, active), 'wounded')]) {
        const look = campLook(w);
        expect(Object.keys(look).sort()).toEqual([...IDS].sort());
        for (const id of IDS) expect(look[id] === null || (CAMP_SPRITE_IDS as readonly string[]).includes(look[id]!)).toBe(true);
      }
    }
  });
});

describe('campLook by research level', () => {
  it('keeps today\'s sprites at level 0 and level 1 of the facilities', () => {
    const look = campLook(researched(['training1', 'hospital1']));
    expect([look.lab, look.barracks, look.market, look.training, look.hospital])
      .toEqual(['lab_idle', 'barracks', 'market', 'training_built', 'hospital_built']);
  });

  it('shows each barracks level', () => {
    expect(campLook(researched(['beds1'])).barracks).toBe('barracks_1');
    expect(campLook(researched(['beds1', 'beds2'])).barracks).toBe('barracks_2');
    expect(campLook(researched(['beds1', 'beds2', 'beds3'])).barracks).toBe('barracks_3');
  });

  it('shows each lab level, idle and busy', () => {
    const busy = { node: 'shotgun', daysLeft: 3 };
    expect(campLook(researched(['labs1'])).lab).toBe('lab_1');
    expect(campLook(researched(['labs1'], busy)).lab).toBe('lab_1_busy');
    expect(campLook(researched(['labs1', 'labs2'])).lab).toBe('lab_2');
    expect(campLook(researched(['labs1', 'labs2'], busy)).lab).toBe('lab_2_busy');
  });

  it('shows each armory level on the market', () => {
    expect(campLook(researched(['armory1'])).market).toBe('market_1');
    expect(campLook(researched(['armory1', 'armory2'])).market).toBe('market_2');
  });

  it('shows hospital II and training II and III, idle and in use', () => {
    const h2 = researched(['hospital1', 'hospital2']);
    expect(campLook(h2).hospital).toBe('hospital_2');
    expect(campLook(withSoldier(h2, 'wounded')).hospital).toBe('hospital_2_busy');
    const t2 = researched(['training1', 'training2']);
    expect(campLook(t2).training).toBe('training_2');
    expect(campLook(withSoldier(t2, 'training')).training).toBe('training_2_busy');
    const t3 = researched(['training1', 'training2', 'training3']);
    expect(campLook(t3).training).toBe('training_3');
    expect(campLook(withSoldier(t3, 'training')).training).toBe('training_3_busy');
  });
});

describe('campImage', () => {
  const ORIGINAL: CampSpriteId[] = [
    'lab_idle', 'lab_busy', 'barracks', 'market', 'training_plot', 'training_built', 'training_busy', 'hospital_plot', 'hospital_built', 'hospital_busy',
  ];
  const only = (ids: CampSpriteId[]) => ({ image: (id: string) => (ids.includes(id as CampSpriteId) ? ({ id } as unknown as CanvasImageSource) : null) });

  it('falls back to a lower level\'s sprite while a level image is missing', () => {
    expect(campImage(only(['barracks', 'barracks_1']), 'barracks_3')).toEqual({ id: 'barracks_1' });
    expect(campImage(only(ORIGINAL), 'lab_2_busy')).toEqual({ id: 'lab_busy' });
    expect(campImage(only(ORIGINAL), 'hospital_2')).toEqual({ id: 'hospital_built' });
    expect(campImage(only(ORIGINAL), 'training_3_busy')).toEqual({ id: 'training_busy' });
  });

  it('reaches one of today\'s sprites from every sprite', () => {
    for (const id of CAMP_SPRITE_IDS) expect(campImage(only(ORIGINAL), id), id).not.toBeNull();
  });

  it('gives null when nothing in the chain has loaded', () => {
    expect(campImage(only([]), 'market_2')).toBeNull();
  });
});

describe('the camp art ids', () => {
  it('are the backdrop and 25 sprites with no duplicates', () => {
    expect(CAMP_ART_IDS).toHaveLength(26);
    expect(new Set(CAMP_ART_IDS).size).toBe(26);
    expect(CAMP_ART_IDS[0]).toBe('camp_backdrop');
  });

  it('give every sprite a size', () => {
    for (const id of CAMP_SPRITE_IDS) {
      expect(SPRITE_SIZE[id].w).toBeGreaterThan(0);
      expect(SPRITE_SIZE[id].h).toBeGreaterThan(0);
    }
    expect(SPRITE_SIZE.lab_idle).toEqual({ w: 120, h: 72 });
    expect(SPRITE_SIZE.hospital_busy).toEqual({ w: 120, h: 72 });
    expect(SPRITE_SIZE.training_built).toEqual({ w: 64, h: 64 });
  });
});
