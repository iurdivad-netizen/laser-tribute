import { THEME_IDS, type ThemeId } from '../core/themes';
import type { GameState, ItemKind, Side, TileKind } from '../core/types';
import type { Figure } from './figure';
import { imageOf, type ImageName } from './image';
import { luminanceRange, recolour, type Ramp } from './recolour';
import { floorVariant } from './sprite';
import { wallVariant } from './wallvariant';

export type { ThemeId };

type Role = 'floorA' | 'floorB' | 'floorC' | 'wall' | 'doorClosed' | 'doorOpen';

export interface Theme {
  name: string;
  /** Families of three floors (the picture, its mirror and its turn); more than one family mixes in, see `tileImage`. */
  floors: readonly ImageName[];
  wall: ImageName;
  doorClosed: ImageName;
  doorOpen: ImageName;
  /** Gradient maps for the piece groups; a group without one keeps the base image. */
  ramps?: { floor?: Ramp; wall?: Ramp; door?: Ramp };
  /** Replaces one role with a named image (no recolouring): the place for a hand-drawn piece. */
  overrides?: Partial<Record<Role, ImageName>>;
  /**
   * The six props (low walls) of the theme, drawn by hand. Even places (0, 2, 4) are the pictures of the map letter `x`, odd
   * ones (1, 3, 5) of `y`; which of the three a prop tile shows depends on its position (see `propFor`). A tall one overhangs the tile above.
   */
  props: readonly [ImageName, ImageName, ImageName, ImageName, ImageName, ImageName];
  /** The marks that lie on the floor now and then (stains, grates, rubble): scenery only, they change nothing in play. */
  decals: readonly ImageName[];
}

const BASE_PIECES = { floors: ['floor_a', 'floor_b', 'floor_c'], wall: 'wall', doorClosed: 'door_closed', doorOpen: 'door_open' } as const;

/** The look of a map's tiles: the base pieces, recoloured by a ramp per group. Ramps are tuned by eye in the dev gallery. */
export const THEMES: Record<ThemeId, Theme> = {
  base: { name: 'Concrete', ...BASE_PIECES, floors: ['floor_a', 'floor_b', 'floor_c', 'floor_plate', 'floor_plate_b', 'floor_plate_c', 'floor_worn', 'floor_worn_b', 'floor_worn_c'], props: ['prop_supply_crate', 'prop_oil_drum', 'prop_sandbags', 'prop_crate_stack', 'prop_barrier', 'prop_tyres'], decals: ['decal_stain', 'decal_cracks', 'decal_debris', 'decal_scorch', 'decal_paint'] },
  timber: {
    name: 'Timber', ...BASE_PIECES, floors: ['floor_timber', 'floor_timber_b', 'floor_timber_c'],
    props: ['prop_wood_crate', 'prop_barrel', 'prop_plank_stack', 'prop_hay_bale', 'prop_workbench', 'prop_cask'], decals: ['decal_straw', 'decal_scrap', 'decal_stain', 'decal_sawdust', 'decal_board'],
    ramps: {
      floor: { shadow: '#24180f', mid: '#41301f', light: '#5e452e' },
      wall: { shadow: '#4a3a28', mid: '#8a6a44', light: '#c7a066' },
      door: { shadow: '#4a2a14', mid: '#d8913e', light: '#fff0c0' },
    },
  },
  steel: {
    name: 'Steel', ...BASE_PIECES, floors: ['floor_steel', 'floor_steel_b', 'floor_steel_c'],
    props: ['prop_machine', 'prop_tank', 'prop_server_rack', 'prop_generator', 'prop_pipe_run', 'prop_console'], decals: ['decal_grate', 'decal_cable', 'decal_stain', 'decal_leak', 'decal_bolts'],
    ramps: {
      floor: { shadow: '#18202a', mid: '#283340', light: '#3c4a5c' },
      wall: { shadow: '#33424f', mid: '#6a7f94', light: '#aebdcb' },
      door: { shadow: '#4a260f', mid: '#e08a30', light: '#ffd9a0' },
    },
  },
  cave: {
    name: 'Cave', ...BASE_PIECES, floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'],
    props: ['prop_boulder', 'prop_rocks', 'prop_stalagmite', 'prop_crystals', 'prop_bone_pile', 'prop_mushrooms'], decals: ['decal_pebbles', 'decal_puddle', 'decal_moss', 'decal_shards', 'decal_bones'],
    ramps: {
      floor: { shadow: '#161c19', mid: '#222b26', light: '#33403a' },
      wall: { shadow: '#2a342d', mid: '#5f6e60', light: '#a7b6a4' },
      door: { shadow: '#4a3016', mid: '#c8903f', light: '#f0d090' },
    },
  },
  stone: {
    name: 'Stone', ...BASE_PIECES, floors: ['floor_stone', 'floor_stone_b', 'floor_stone_c'],
    props: ['prop_pillar', 'prop_urn', 'prop_statue', 'prop_brazier', 'prop_sarcophagus', 'prop_broken_column'], decals: ['decal_rubble', 'decal_chips', 'decal_rune', 'decal_web', 'decal_ash'],
    ramps: {
      floor: { shadow: '#23211e', mid: '#33312d', light: '#44413c' },
      wall: { shadow: '#5a5e66', mid: '#9a9ea6', light: '#d4d6da' },
      door: { shadow: '#3a281a', mid: '#b88a4c', light: '#f2d9a8' },
    },
  },
};

/** The theme of the mission being drawn: the one the mission was created with. */
export function themeFor(state: GameState): ThemeId {
  return state.theme;
}

const recoloured = new Map<string, Figure>();

/** The image of a piece in a theme: the override, else the base image recoloured by the group's ramp, else the base image. */
function piece(id: ThemeId, group: 'floor' | 'wall' | 'door', image: ImageName, override?: ImageName): Figure {
  if (override) return imageOf(override);
  const ramp = THEMES[id].ramps?.[group];
  if (!ramp) return imageOf(image);
  const key = `${id}:${group}:${image}`;
  let fig = recoloured.get(key);
  if (!fig) {
    // the closed and open door share one brightness range, so the leaf has the same colour in both and the open doorway stays dark
    const range = group === 'door' ? luminanceRange([imageOf(THEMES[id].doorClosed), imageOf(THEMES[id].doorOpen)]) : undefined;
    fig = recolour(imageOf(image), ramp, `${image}@${id}`, range);
    recoloured.set(key, fig);
  }
  return fig;
}

const FLOOR_ROLES: Role[] = ['floorA', 'floorB', 'floorC'];

/** The image of a tile. `open` is whether the player last saw the door open; it only matters for doors. */
export function tileImage(theme: string, kind: TileKind, open: boolean, x: number, y: number): Figure {
  const id: ThemeId = (THEME_IDS as readonly string[]).includes(theme) ? (theme as ThemeId) : 'base';
  const t = THEMES[id];
  if (kind === 'wall') return piece(id, 'wall', t.wall, t.overrides?.wall);
  if (kind === 'door') {
    return open ? piece(id, 'door', t.doorOpen, t.overrides?.doorOpen) : piece(id, 'door', t.doorClosed, t.overrides?.doorClosed);
  }
  const v = floorVariant(x, y);
  // a theme with several families of floors lays the first on half its tiles and shares the rest among the others
  const families = t.floors.length / 3;
  const pick = (cellHash(x, y) >>> 20) % 8;
  const family = families === 1 || pick < 4 ? 0 : 1 + (pick % (families - 1));
  return piece(id, 'floor', t.floors[family * 3 + v], family === 0 ? t.overrides?.[FLOOR_ROLES[v]] : undefined);
}

/** The prop image of a theme: variant 0 to 5. An unknown or inherited theme id gives the base theme's. */
export function propImage(theme: string, variant: 0 | 1 | 2 | 3 | 4 | 5): Figure {
  const id: ThemeId = (THEME_IDS as readonly string[]).includes(theme) ? (theme as ThemeId) : 'base';
  return imageOf(THEMES[id].props[variant]);
}

/** A steady number for a tile, so the same tile always gets the same scenery. */
export function cellHash(x: number, y: number): number {
  let h = Math.imul(x + 7, 2246822519) ^ Math.imul(y + 13, 3266489917);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The prop a prop tile shows: the map's letter picks the kind (0 or 1), the position picks which of that kind's three pictures. */
export function propFor(theme: string, letter: 0 | 1, x: number, y: number): Figure {
  const pick = (cellHash(x, y) >>> 8) % 3;
  return propImage(theme, (letter + 2 * pick) as 0 | 1 | 2 | 3 | 4 | 5);
}

/** Share of floor tiles that carry a decal, in 100ths. */
export const DECAL_PER_100 = 14;

/** The decal lying on the floor tile at (x, y), or null for a bare one. Same answer every time for the same tile. */
export function decalFor(theme: string, x: number, y: number): Figure | null {
  const id: ThemeId = (THEME_IDS as readonly string[]).includes(theme) ? (theme as ThemeId) : 'base';
  const h = cellHash(y, x);
  if (h % 100 >= DECAL_PER_100) return null;
  const decals = THEMES[id].decals;
  return imageOf(decals[(h >>> 12) % decals.length]);
}

const wallVariants = new Map<string, Figure>();

/** The wall of a theme with the edges of `mask` (see `wallMask`); mask 0 is the plain wall. Cached per theme and mask. */
export function wallImage(theme: string, mask: number): Figure {
  const id: ThemeId = (THEME_IDS as readonly string[]).includes(theme) ? (theme as ThemeId) : 'base';
  const base = tileImage(id, 'wall', false, 0, 0);
  if (mask === 0) return base;
  const key = `${id}:${mask}`;
  let fig = wallVariants.get(key);
  if (!fig) {
    fig = wallVariant(base, mask, `${base.name}#${mask}`);
    wallVariants.set(key, fig);
  }
  return fig;
}

const ITEM_IMAGES: Record<ItemKind, ImageName> = { rifle: 'item_rifle', pistol: 'item_pistol', grenade: 'item_grenade', shotgun: 'item_shotgun', smg: 'item_smg', sniper: 'item_sniper', lance: 'item_lance', spitter: 'item_spitter' };

export function itemImage(kind: ItemKind): Figure {
  return imageOf(ITEM_IMAGES[kind]);
}

export function corpseImage(side: Side): Figure {
  return imageOf(side === 'player' ? 'corpse_player' : 'corpse_enemy');
}
