import { hostile, isAlien } from './factions';
import { CONFIG, CREATURES, WEAPONS } from './config';
import { damageTaken } from './combat';
import { chebyshev, unitAt } from './geometry';
import type { GameEvent, GameState, Pos, SpawnerRole, Unit } from './types';

export const isSpawner = (u: Unit): boolean => u.role === 'portal' || u.role === 'egg';

/** A free floor tile at least `clear` tiles from every living human, squad or enemy; the mission seed picks it. On a cramped map, one of the tiles farthest from them. */
function appearAt(s: GameState): Pos | null {
  const humans = s.units.filter((u) => u.alive && !isAlien(u));
  const spots: { at: Pos; d: number }[] = [];
  s.tiles.forEach((row, y) => row.forEach((tile, x) => {
    if (tile.kind !== 'floor' || unitAt(s, { x, y })) return;
    spots.push({ at: { x, y }, d: Math.min(...humans.map((u) => chebyshev(u.pos, { x, y }))) });
  }));
  const best = Math.min(CREATURES.clear, Math.max(...spots.map((p) => p.d)));
  const far = spots.filter((p) => p.d >= best);
  return far.length ? far[(s.rngState >>> 0) % far.length].at : null;
}

function hatch(s: GameState, u: Unit): void {
  const role = u.role === 'portal' ? 'riftstalker' : 'broodwarden';
  const def = CREATURES[role];
  u.role = role;
  u.name = role === 'riftstalker' ? 'Riftstalker' : 'Broodwarden';
  u.hp = u.maxHp = def.hp;
  u.ap = u.maxAp = def.ap;
  if (role === 'riftstalker') {
    u.weapon = CREATURES.riftstalker.weapon;
    u.ammo = WEAPONS[u.weapon].magazine;
    u.clips = CONFIG.maxClips;
    u.accuracy = CREATURES.riftstalker.accuracy;
  }
}

/** Run as the enemy turn starts: portals and eggs that lasted the player's turn open, then a due one appears. */
export function creatureTurn(s: GameState, events: GameEvent[]): void {
  for (const u of s.units) if (u.alive && isSpawner(u)) hatch(s, u);
  const due = s.ambush;
  if (!due || s.turnNumber < due.turn) return;
  const pos = appearAt(s);
  if (!pos) return; // nowhere in view: next turn
  delete s.ambush;
  addSpawner(s, due.role, pos);
  events.push({ type: 'arrived', at: pos });
}

/** The most hybrids this mission can have; the dead count, so the limit holds all fight. Only soldiers have ids in 'e': generators and captives are on the enemy side too. */
function mostHybrids(s: GameState): number {
  if (!s.mopUp) return CREATURES.most;
  const soldiers = s.units.filter((u) => u.id.startsWith('e')).length;
  return Math.min(CREATURES.most, Math.max(1, Math.floor(soldiers / CREATURES.perSoldiers)));
}

function addSpawner(s: GameState, role: SpawnerRole, pos: Pos): void {
  const n = s.units.filter((u) => u.id.startsWith('h')).length;
  if (n >= mostHybrids(s)) return;
  const hp = CREATURES.hp[role];
  s.units.push({
    id: `h${n + 1}`, name: role === 'portal' ? 'Portal' : 'Egg', side: 'enemy', role, pos: { ...pos }, facing: 4,
    hp, maxHp: hp, ap: 0, maxAp: 0, weapon: 'pistol', ammo: 0, clips: 0, grenades: 0, throwable: 'frag', apPenalty: 0,
    alive: true, alert: false, accuracy: 0, rank: '', kills: 0, gadget: null, attachment: null, patrol: [], patrolIndex: 0,
  });
}

/** Whoever `killer` kills, of either side, leaves an egg (Broodwarden) or a portal (Riftstalker) where they fell. */
export function breed(s: GameState, events: GameEvent[], killer: Unit): void {
  const role = killer.role === 'broodwarden' ? 'egg' : killer.role === 'riftstalker' ? 'portal' : null;
  if (!role) return;
  for (const e of events) {
    const dead = e.type === 'died' ? s.units.find((u) => u.id === e.unitId) : undefined;
    if (e.type === 'died' && dead && hostile(killer, dead) && !isSpawner(dead)) addSpawner(s, role, e.at);
  }
}

/**
 * A killed Riftstalker leaves its lance and a killed Broodwarden its spitter where it fell (the nearest free floor
 * tile when something already lies there). The weapon exists in this mission only: it is not in the shop, the stash or
 * the armory, and a soldier who carries it home leaves it behind. Portals and eggs drop nothing.
 */
export function dropWeapon(s: GameState, events: GameEvent[]): void {
  for (const e of events.slice()) {
    const dead = e.type === 'died' ? s.units.find((u) => u.id === e.unitId) : undefined;
    if (e.type !== 'died' || (dead?.role !== 'riftstalker' && dead?.role !== 'broodwarden')) continue;
    const id = `drop-${dead.id}`;
    if (s.items.some((i) => i.id === id)) continue;
    const at = freeSpot(s, e.at);
    if (!at) continue;
    const kind = CREATURES.drop[dead.role];
    s.items.push({ id, pos: at, kind, ammo: WEAPONS[kind].magazine });
    events.push({ type: 'dropped', at: { ...at }, kind });
  }
}

/** `from` itself, or else the nearest tile around it, that is floor with no item on it. */
function freeSpot(s: GameState, from: Pos): Pos | null {
  for (const r of [0, 1, 2]) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const p = { x: from.x + dx, y: from.y + dy };
        if (s.tiles[p.y]?.[p.x]?.kind === 'floor' && !s.items.some((i) => i.pos.x === p.x && i.pos.y === p.y)) return p;
      }
    }
  }
  return null;
}

/** A dying Broodwarden sprays acid on every soldier next to it, of either side. */
export function acidBurst(s: GameState, events: GameEvent[]): void {
  for (const e of events.slice()) {
    const dead = e.type === 'died' ? s.units.find((u) => u.id === e.unitId) : undefined;
    if (e.type !== 'died' || dead?.role !== 'broodwarden') continue;
    for (const u of s.units) {
      if (!u.alive || !hostile(dead, u) || chebyshev(u.pos, e.at) !== 1) continue;
      const damage = damageTaken(u, CREATURES.broodwarden.acid);
      u.hp = Math.max(0, u.hp - damage);
      events.push({ type: 'burned', unitId: u.id, damage, at: { ...u.pos } });
      if (u.hp <= 0) {
        u.alive = false;
        events.push({ type: 'died', unitId: u.id, at: { ...u.pos } });
        if (!isSpawner(u)) addSpawner(s, 'egg', u.pos);
      }
    }
  }
}
