import type { Art } from '../art/planetimages';
import { levelsOf } from '../core/world/base';
import type { World } from '../core/world/world';
import type { BuildingId } from './base';

export type CampSpriteId =
  | 'lab_idle' | 'lab_busy' | 'barracks' | 'market'
  | 'training_plot' | 'training_built' | 'training_busy'
  | 'hospital_plot' | 'hospital_built' | 'hospital_busy'
  | 'barracks_1' | 'barracks_2' | 'barracks_3'
  | 'lab_1' | 'lab_1_busy' | 'lab_2' | 'lab_2_busy'
  | 'market_1' | 'market_2'
  | 'hospital_2' | 'hospital_2_busy'
  | 'training_2' | 'training_2_busy' | 'training_3' | 'training_3_busy';
/** Every image of the camp set: the backdrop, and the building sprites. */
export type CampArtId = 'camp_backdrop' | CampSpriteId;

export const CAMP_SPRITE_IDS: readonly CampSpriteId[] = [
  'lab_idle', 'lab_busy', 'barracks', 'market',
  'training_plot', 'training_built', 'training_busy',
  'hospital_plot', 'hospital_built', 'hospital_busy',
  'barracks_1', 'barracks_2', 'barracks_3',
  'lab_1', 'lab_1_busy', 'lab_2', 'lab_2_busy',
  'market_1', 'market_2',
  'hospital_2', 'hospital_2_busy',
  'training_2', 'training_2_busy', 'training_3', 'training_3_busy',
];
export const CAMP_ART_IDS: readonly CampArtId[] = [
  'camp_backdrop', ...CAMP_SPRITE_IDS,
];

const WIDE = { w: 120, h: 72 };
const SQUARE = { w: 64, h: 64 };
/** Pixel size of each building sprite: the training ground is square, the rest wide. */
export const SPRITE_SIZE: Record<CampSpriteId, { w: number; h: number }> = Object.fromEntries(
  CAMP_SPRITE_IDS.map((id) => [id, id.startsWith('training') ? SQUARE : WIDE]),
) as Record<CampSpriteId, { w: number; h: number }>;

/** The sprite a level below each upgraded one, shown while its own image has not loaded. */
const LOWER: Partial<Record<CampSpriteId, CampSpriteId>> = {
  barracks_3: 'barracks_2', barracks_2: 'barracks_1', barracks_1: 'barracks',
  lab_2: 'lab_1', lab_1: 'lab_idle', lab_2_busy: 'lab_1_busy', lab_1_busy: 'lab_busy',
  market_2: 'market_1', market_1: 'market',
  hospital_2: 'hospital_built', hospital_2_busy: 'hospital_busy',
  training_3: 'training_2', training_2: 'training_built', training_3_busy: 'training_2_busy', training_2_busy: 'training_busy',
};

/** The sprite's image, or the nearest lower level's that has loaded; null when none has. */
export function campImage(art: Art<CampArtId>, id: CampSpriteId): CanvasImageSource | null {
  for (let at: CampSpriteId | undefined = id; at; at = LOWER[at]) {
    const image = art.image(at);
    if (image) return image;
  }
  return null;
}

/** Which sprite each building shows now: its research level's look, busy while it is in use; facilities are a plot until researched. */
export function campLook(w: World): Record<BuildingId, CampSpriteId | null> {
  const levels = levelsOf(w.research.done);
  const inUse = (status: 'training' | 'wounded') => w.soldiers.some((s) => s.status === status);
  const busyLab = w.research.active !== null;
  const lab: CampSpriteId[] = busyLab ? ['lab_busy', 'lab_1_busy', 'lab_2_busy'] : ['lab_idle', 'lab_1', 'lab_2'];
  const training: CampSpriteId[] = inUse('training')
    ? ['training_plot', 'training_busy', 'training_2_busy', 'training_3_busy']
    : ['training_plot', 'training_built', 'training_2', 'training_3'];
  const hospital: CampSpriteId[] = inUse('wounded')
    ? ['hospital_plot', 'hospital_busy', 'hospital_2_busy']
    : ['hospital_plot', 'hospital_built', 'hospital_2'];
  return {
    lab: lab[levels.labs],
    barracks: (['barracks', 'barracks_1', 'barracks_2', 'barracks_3'] as const)[levels.beds],
    market: (['market', 'market_1', 'market_2'] as const)[levels.armory],
    training: training[levels.training],
    hospital: hospital[levels.hospital],
    wait: null, // the fire pit and the gate are painted into the backdrop
    planet: null,
  };
}
