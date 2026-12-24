import { THEME_IDS, type ThemeId } from '../core/themes';
import type { GameState, ItemKind, Side, TileKind } from '../core/types';
import type { Figure } from './figure';
import { imageOf, type ImageName } from './image';
import { luminanceRange, recolour, type Ramp } from './recolour';
import { floorVariant } from './sprite';
import { buildDoor, buildWall } from './walls';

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
  /** The floors rooms can have besides the first one: a family of `floors`-like pictures under its own ramp. */
  rooms: readonly { floors: readonly [ImageName, ImageName, ImageName]; ramp: Ramp }[];
  /** The marks that lie on the floor now and then (stains, grates, rubble): scenery only, they change nothing in play. */
  decals: readonly ImageName[];
}

const BASE_PIECES = { floors: ['floor_a', 'floor_b', 'floor_c'], wall: 'wall', doorClosed: 'door_closed', doorOpen: 'door_open' } as const;

/** The look of a map's tiles: the base pieces, recoloured by a ramp per group. Ramps are tuned by eye in the dev gallery. */
export const THEMES: Record<ThemeId, Theme> = {
  base: { name: 'Concrete', ...BASE_PIECES,
    rooms: [{ floors: ['floor_stone', 'floor_stone_b', 'floor_stone_c'], ramp: { shadow: '#1c1e24', mid: '#2f3138', light: '#42454e' } }, { floors: ['floor_steel', 'floor_steel_b', 'floor_steel_c'], ramp: { shadow: '#1d1f22', mid: '#303236', light: '#45484c' } }],
    floors: ['floor_a', 'floor_b', 'floor_c', 'floor_plate', 'floor_plate_b', 'floor_plate_c', 'floor_worn', 'floor_worn_b', 'floor_worn_c'], props: ['prop_supply_crate', 'prop_oil_drum', 'prop_sandbags', 'prop_crate_stack', 'prop_barrier', 'prop_tyres'], decals: ['decal_stain', 'decal_cracks', 'decal_debris', 'decal_scorch', 'decal_paint'] },
  timber: {
    name: 'Timber', ...BASE_PIECES,
    rooms: [{ floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'], ramp: { shadow: '#231a10', mid: '#3a2c1c', light: '#54412a' } }, { floors: ['floor_stone', 'floor_stone_b', 'floor_stone_c'], ramp: { shadow: '#26201a', mid: '#3c332a', light: '#544839' } }],
    floors: ['floor_timber', 'floor_timber_b', 'floor_timber_c'],
    props: ['prop_wood_crate', 'prop_barrel', 'prop_plank_stack', 'prop_hay_bale', 'prop_workbench', 'prop_cask'], decals: ['decal_straw', 'decal_scrap', 'decal_stain', 'decal_sawdust', 'decal_board'],
    ramps: {
      floor: { shadow: '#24180f', mid: '#41301f', light: '#5e452e' },
      wall: { shadow: '#4a3a28', mid: '#8a6a44', light: '#c7a066' },
      door: { shadow: '#4a2a14', mid: '#d8913e', light: '#fff0c0' },
    },
  },
  steel: {
    name: 'Steel', ...BASE_PIECES,
    rooms: [{ floors: ['floor_plate', 'floor_plate_b', 'floor_plate_c'], ramp: { shadow: '#161c26', mid: '#2a3442', light: '#3d4a5c' } }, { floors: ['floor_stone', 'floor_stone_b', 'floor_stone_c'], ramp: { shadow: '#1a2028', mid: '#2b333e', light: '#3f4a58' } }],
    floors: ['floor_steel', 'floor_steel_b', 'floor_steel_c'],
    props: ['prop_machine', 'prop_tank', 'prop_server_rack', 'prop_generator', 'prop_pipe_run', 'prop_console'], decals: ['decal_grate', 'decal_cable', 'decal_stain', 'decal_leak', 'decal_bolts'],
    ramps: {
      floor: { shadow: '#18202a', mid: '#283340', light: '#3c4a5c' },
      wall: { shadow: '#33424f', mid: '#6a7f94', light: '#aebdcb' },
      door: { shadow: '#4a260f', mid: '#e08a30', light: '#ffd9a0' },
    },
  },
  cave: {
    name: 'Cave', ...BASE_PIECES,
    rooms: [{ floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'], ramp: { shadow: '#142018', mid: '#22342a', light: '#34503c' } }, { floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'], ramp: { shadow: '#1e1a14', mid: '#322b22', light: '#4a4032' } }],
    floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'],
    props: ['prop_boulder', 'prop_rocks', 'prop_stalagmite', 'prop_crystals', 'prop_bone_pile', 'prop_mushrooms'], decals: ['decal_pebbles', 'decal_puddle', 'decal_moss', 'decal_shards', 'decal_bones'],
    ramps: {
      floor: { shadow: '#161c19', mid: '#222b26', light: '#33403a' },
      wall: { shadow: '#2a342d', mid: '#5f6e60', light: '#a7b6a4' },
      door: { shadow: '#4a3016', mid: '#c8903f', light: '#f0d090' },
    },
  },
  stone: {
    name: 'Stone', ...BASE_PIECES,
    rooms: [{ floors: ['floor_plate', 'floor_plate_b', 'floor_plate_c'], ramp: { shadow: '#1f1d22', mid: '#322f38', light: '#45414e' } }, { floors: ['floor_cave', 'floor_cave_b', 'floor_cave_c'], ramp: { shadow: '#241d18', mid: '#372d26', light: '#4a3e34' } }],
    floors: ['floor_stone', 'floor_stone_b', 'floor_stone_c'],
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

/** The floor of a tile in room `room`: rooms share the theme's floors out among them. The gaps between rooms (null) have the first. */
export function roomFloor(theme: string, room: number | null, x: number, y: number): Figure {
  const id = themeId(theme);
  const kinds = THEMES[id].rooms;
  const pick = room === null ? 0 : (cellHash(room, 5) >>> 9) % (kinds.length + 1);
  if (pick === 0) return tileImage(id, 'floor', false, x, y);
  const { floors, ramp } = kinds[pick - 1];
  const image = floors[floorVariant(x, y)];
  return cached(`${id}:room${pick}:${image}`, () => recolour(imageOf(image), ramp, `${image}@${id}.${pick}`));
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

/**
 * The prop a prop tile shows: the map's letter picks the kind (0 or 1), the position picks which of that kind's three
 * pictures. In a room, four in five show the room's own picture, so a store looks like a store.
 */
export function propFor(theme: string, letter: 0 | 1, x: number, y: number, room: number | null = null): Figure {
  const h = cellHash(x, y);
  const pick = room !== null && (h >>> 16) % 5 !== 0 ? (cellHash(room, 9) >>> 8) % 3 : (h >>> 8) % 3;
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

const built = new Map<string, Figure>();
function cached(key: string, build: () => Figure): Figure {
  let fig = built.get(key);
  if (!fig) built.set(key, (fig = build()));
  return fig;
}

const themeId = (theme: string): ThemeId => ((THEME_IDS as readonly string[]).includes(theme) ? (theme as ThemeId) : 'base');

/** The wall of a theme with the open sides of `mask` (see `wallMask`), in one of four variants by position. Cached. */
export function wallImage(theme: string, mask: number, x = 0, y = 0): Figure {
  const id = themeId(theme);
  const v = (cellHash(x, y) >>> 4) % 4;
  return cached(`${id}:${mask}:${v}`, () => buildWall(id, mask, v));
}

/** The door of a theme: `side` for one in a wall that runs up and down. Cached. */
export function doorImage(theme: string, side: boolean, open: boolean): Figure {
  const id = themeId(theme);
  return cached(`${id}:door:${side}:${open}`, () => buildDoor(id, side, open));
}

const ITEM_IMAGES: Record<ItemKind, ImageName> = { rifle: 'item_rifle', pistol: 'item_pistol', grenade: 'item_grenade', shotgun: 'item_shotgun', smg: 'item_smg', sniper: 'item_sniper', lance: 'item_lance', spitter: 'item_spitter' };

export function itemImage(kind: ItemKind): Figure {
  return imageOf(ITEM_IMAGES[kind]);
}

export function corpseImage(side: Side): Figure {
  return imageOf(side === 'player' ? 'corpse_player' : 'corpse_enemy');
}
