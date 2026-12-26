import type { ThemeId } from './themes';

export type Side = 'player' | 'enemy';

export interface Pos {
  x: number;
  y: number;
}

/** 0 = N, 1 = NE, 2 = E, 3 = SE, 4 = S, 5 = SW, 6 = W, 7 = NW */
export type Facing = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type TileKind = 'floor' | 'wall' | 'door';

export interface Tile {
  kind: TileKind;
  open: boolean; // only meaningful when kind === 'door'
  /** A low wall (a prop): it blocks movement like a wall but not sight. Only set on wall tiles. */
  low?: boolean;
  /** Which kind of prop a low wall shows: 0 or 1 (the map letters x and y); the position picks the picture. */
  prop?: 0 | 1;
}

/** What the shop sells, and what the squad can keep. */
export type StockWeaponId = 'pistol' | 'rifle' | 'shotgun' | 'smg' | 'sniper';
/** What a killed hybrid drops: it can be picked up for the one mission only, and is never stocked, sold or kept. */
export type DropWeaponId = 'lance' | 'spitter';
export type WeaponId = StockWeaponId | DropWeaponId;
export type ThrowableId = 'frag' | 'smoke' | 'flash' | 'incendiary';
export type GadgetId = 'medkit' | 'armour' | 'scanner';
export type AttachmentId = 'scope';
export type ItemKind = WeaponId | 'grenade';
export type ShotMode = 'snap' | 'aimed';
/** What an enemy does on the battlefield beyond carrying a gun; absent means a plain rifleman. */
export type EnemyRole = 'sniper' | 'rusher' | 'officer' | 'flanker' | 'generator' | 'captive' | CreatureRole | SpawnerRole;
/** A story mission's goal other than killing everyone. */
export type ObjectiveKind = 'officer' | 'sabotage' | 'hold' | 'rescue';
export type Objective = { kind: 'officer' | 'sabotage'; target: string } | { kind: 'hold'; turns: number } | { kind: 'rescue'; target: string; exit: Pos };
/** What a promoted story soldier can pick up; the rules are in `PERKS`. */
export type PerkId = 'quick' | 'keen' | 'medic' | 'nimble' | 'deadeye' | 'runner';
/** The two elite hybrids, and what each one comes out of. */
export type CreatureRole = 'riftstalker' | 'broodwarden';
export type SpawnerRole = 'portal' | 'egg';

export interface Unit {
  id: string;
  /** Display name; campaign soldiers carry their roster name. */
  name: string;
  side: Side;
  pos: Pos;
  facing: Facing;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  weapon: WeaponId;
  grenades: number;
  /** The kind of the grenades carried (one kind per soldier). */
  throwable: ThrowableId;
  /** AP this unit loses at the start of its next turn (a flashbang); cleared when applied. */
  apPenalty: number;
  alive: boolean;
  /** On alert: keeps AP for the other side's turn and fires at enemies that move into view. */
  alert: boolean;
  /** Added to the weapon's accuracy. 0 for Rookies and enemies. */
  accuracy: number;
  /** Rank name for soldiers ('Rookie', 'Private', ...); '' for enemies. */
  rank: string;
  /** Rounds left in the gun. */
  ammo: number;
  /** Spare clips: each reload uses one. Clips fit any weapon. */
  clips: number;
  /** Enemies killed in this mission, credited to the shooter or grenade thrower. */
  kills: number;
  /** The one gadget carried: 'medkit' and 'scanner' are used up, 'armour' is worn for the whole mission. */
  gadget: GadgetId | null;
  /** The weapon attachment carried (a sightscope), separate from the gadget; worn for the whole mission. */
  attachment: AttachmentId | null;
  patrol: Pos[];
  patrolIndex: number;
  /** Enemies only, and only from mission 3 of the campaign; undefined for the tutorial and for plain riflemen. */
  role?: EnemyRole;
  /** Story mode: the perks picked at promotions. */
  perks?: PerkId[];
}

export interface Hazard {
  pos: Pos;
  kind: 'smoke' | 'fire';
  /** Player turns left; removed at 0. */
  turnsLeft: number;
}

export interface FloorItem {
  id: string;
  pos: Pos;
  kind: ItemKind;
  /** Rounds in a weapon lying on the floor; absent means a full magazine (map-placed weapons). */
  ammo?: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameState {
  width: number;
  height: number;
  tiles: Tile[][]; // tiles[y][x]
  units: Unit[];
  items: FloorItem[];
  turn: Side;
  turnNumber: number;
  rngState: number;
  /** A second seeded stream for critical-hit draws, so crits never change the hit and miss sequence. */
  critState: number;
  explored: boolean[][]; // explored[y][x], the player's map memory
  /** doorMemory[y][x]: whether the player last saw that door open; only updated while the door is in view. */
  doorMemory: boolean[][];
  enemyMemory: Pos | null; // where the enemy side last saw a player unit
  /** Enemy positions found by a scan this turn; cleared when the player ends the turn. Never read by the AI. */
  scanned: Pos[];
  /** Smoke and fire left by throwables. */
  hazards: Hazard[];
  /** Reaction shots already taken this turn, as 'shooterId>targetId'. Cleared when a turn ends. */
  reacted: string[];
  status: GameStatus;
  /** A portal or egg still to appear, from the enemy turn of `turn` on; absent once it has, or with no creature. */
  ambush?: { role: SpawnerRole; turn: number };
  /** A defence: the enemies come for the squad instead of patrolling. */
  assault?: boolean;
  /** Set in story mode only: the last two enemies show on the map, so no fight ends in a search, and creatures are limited by the number of soldiers. */
  mopUp?: boolean;
  /** Story mode: a win within this many turns pays a bonus. */
  bonusTurns?: number;
  /** Wins the mission without killing everyone. */
  objective?: Objective;
  /** The look of the map's tiles; set from the map type when the mission is created. */
  theme: ThemeId;
}

export type Command =
  | { type: 'Move'; unitId: string; to: Pos }
  | { type: 'Turn'; unitId: string; facing: Facing }
  | { type: 'SnapShot'; unitId: string; targetId: string }
  | { type: 'AimedShot'; unitId: string; targetId: string }
  | { type: 'Stab'; unitId: string; targetId: string }
  | { type: 'Reload'; unitId: string }
  | { type: 'OpenDoor'; unitId: string; at: Pos }
  | { type: 'CloseDoor'; unitId: string; at: Pos }
  | { type: 'PickUp'; unitId: string; itemId: string }
  | { type: 'Throw'; unitId: string; at: Pos }
  | { type: 'Alert'; unitId: string; on: boolean }
  | { type: 'Heal'; unitId: string; targetId: string }
  | { type: 'Scan'; unitId: string }
  | { type: 'EndTurn' };

export type GameEvent =
  | { type: 'moved'; unitId: string; from: Pos; to: Pos }
  | { type: 'turned'; unitId: string; facing: Facing }
  | { type: 'alert'; unitId: string; on: boolean }
  | {
      type: 'shot';
      unitId: string;
      targetId: string;
      mode: ShotMode;
      hit: boolean;
      crit: boolean;
      damage: number;
      from: Pos;
      impact: Pos;
    }
  | { type: 'stab'; unitId: string; targetId: string; hit: boolean; damage: number; from: Pos; at: Pos; claw?: boolean }
  | { type: 'reloaded'; unitId: string; ammo: number; at: Pos }
  | { type: 'died'; unitId: string; at: Pos }
  /** A killed hybrid left a weapon lying where it fell. */
  | { type: 'dropped'; at: Pos; kind: DropWeaponId }
  | { type: 'doorChanged'; at: Pos; open: boolean }
  | { type: 'pickedUp'; unitId: string; itemId: string; kind: ItemKind }
  | {
      type: 'grenade';
      unitId: string;
      kind: ThrowableId;
      /** Where it was thrown from, so the throw can be shown; without it the blast happens at once. */
      from?: Pos;
      at: Pos;
      hits: { unitId: string; damage: number }[];
      /** `open`: it stood open, so it is shown so while the grenade is still in the air. */
      doorsDestroyed: (Pos & { open?: boolean })[];
      /** The tiles that now hold a hazard from this throw. */
      hazards: Pos[];
      /** Units given an AP penalty. */
      stunned: string[];
    }
  | { type: 'burned'; unitId: string; damage: number; at: Pos }
  | { type: 'healed'; unitId: string; targetId: string; amount: number; from: Pos; at: Pos }
  | { type: 'scanned'; unitId: string; found: Pos[] }
  | { type: 'turnEnded'; side: Side }
  /** The mission's first portal or egg has appeared. */
  /** A soldier reached the captive, who now follows the player's orders. */
  | { type: 'freed'; unitId: string; at: Pos }
  | { type: 'arrived'; at: Pos }
  | { type: 'gameOver'; winner: Side };

export type Result =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; reason: string };
