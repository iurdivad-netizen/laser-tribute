import { CAPITAL_REGION, REGIONS } from '../core/world/planet';
import type { Holder, World } from '../core/world/world';
import { UI } from '../ui/frame';
import { PLANET_AREAS, areaOfRegion, type PlanetArea } from './comic';

export type EmblemId =
  | 'outpost_enemy' | 'outpost_taken' | 'settlement_neutral' | 'settlement_allied'
  | 'wild_a' | 'wild_b' | 'wild_visited' | 'start_ship' | 'citadel_enemy' | 'citadel_taken';
export type StampId = 'scorch' | 'cleared' | 'fields';
/** The small picture of a place in the side panel. */
type PlainViewId = 'view_outpost' | 'view_outpost_taken' | 'view_settlement' | 'view_wild' | 'view_citadel';
/** A place picture painted for one area's terrain; optional, the plain picture shows until it exists. */
export type AreaViewId = `${Exclude<PlainViewId, 'view_citadel'>}_${PlanetArea}`;
export type ViewId = PlainViewId | AreaViewId;
export type PlanetArtId = 'backdrop' | EmblemId | `stamp_${StampId}` | ViewId;

export const EMBLEM_IDS: readonly EmblemId[] = [
  'outpost_enemy', 'outpost_taken', 'settlement_neutral', 'settlement_allied',
  'wild_a', 'wild_b', 'wild_visited', 'start_ship', 'citadel_enemy', 'citadel_taken',
];
export const STAMP_IDS: readonly StampId[] = ['scorch', 'cleared', 'fields'];
const PLAIN_VIEW_IDS: readonly PlainViewId[] = ['view_outpost', 'view_outpost_taken', 'view_settlement', 'view_wild', 'view_citadel'];
// shortcut: every kind in every area (20), though only 16 have a region; trim if the art budget gets tight
export const AREA_VIEW_IDS: readonly AreaViewId[] = (['view_outpost', 'view_outpost_taken', 'view_settlement', 'view_wild'] as const)
  .flatMap((v) => PLANET_AREAS.map((a) => `${v}_${a}` as const));
export const VIEW_IDS: readonly ViewId[] = [...PLAIN_VIEW_IDS, ...AREA_VIEW_IDS];
export const PLANET_ART_IDS: readonly PlanetArtId[] = [
  'backdrop', ...EMBLEM_IDS, ...STAMP_IDS.map((s) => `stamp_${s}` as const), ...VIEW_IDS,
];
/** Size of a place picture in the side panel. */
export const VIEW_PICTURE = { w: 116, h: 80 } as const;

/** The picture of a region in the side panel: the landing site sits in the wilds, and an outpost the player holds shows as captured. */
export function regionView(w: World, id: number): PlainViewId {
  if (id === CAPITAL_REGION) return 'view_citadel';
  const kind = REGIONS[id].kind;
  if (kind === 'enemy') return w.regions[id].holder === 'player' ? 'view_outpost_taken' : 'view_outpost';
  if (kind === 'neutral') return 'view_settlement';
  return 'view_wild';
}

/** The pictures to try for a region, best first: the one painted for its area's terrain, then the plain one. */
export function regionViews(w: World, id: number): ViewId[] {
  const plain = regionView(w, id);
  return plain === 'view_citadel' ? [plain] : [`${plain}_${areaOfRegion(id)}`, plain];
}

/** Pixel size of each emblem on the map: places 20, the landing ship 24, the citadels 32. */
export const FOOTPRINT: Record<EmblemId, number> = {
  outpost_enemy: 20, outpost_taken: 20, settlement_neutral: 20, settlement_allied: 20,
  wild_a: 20, wild_b: 20, wild_visited: 20, start_ship: 24, citadel_enemy: 32, citadel_taken: 32,
};

export interface RegionLook {
  /** The painted ground patch under the place, or none. */
  stamp: StampId | null;
  emblem: EmblemId;
  /** The owner's colour, drawn as a soft glow under the place so ownership reads on any ground. */
  tint: string;
}

const TINT: Record<Holder, string> = {
  enemy: UI.red, player: UI.green, allied: UI.blue, neutral: UI.accent, wild: UI.dim,
};
const STAMP: Record<Holder, StampId | null> = {
  enemy: 'scorch', player: 'cleared', allied: 'fields', neutral: null, wild: null,
};

function emblemOf(w: World, id: number): EmblemId {
  const kind = REGIONS[id].kind;
  const state = w.regions[id];
  if (kind === 'start') return 'start_ship';
  if (id === CAPITAL_REGION) return state.holder === 'player' ? 'citadel_taken' : 'citadel_enemy';
  if (kind === 'enemy') return state.holder === 'player' ? 'outpost_taken' : 'outpost_enemy';
  if (kind === 'neutral') return state.holder === 'allied' ? 'settlement_allied' : 'settlement_neutral';
  if (state.visited) return 'wild_visited';
  return id % 2 === 0 ? 'wild_a' : 'wild_b';
}

/** What a region looks like on the planet map, from its owner and whether its supplies were taken. */
export function regionLook(w: World, id: number): RegionLook {
  const holder = w.regions[id].holder;
  return { stamp: STAMP[holder], emblem: emblemOf(w, id), tint: TINT[holder] };
}
