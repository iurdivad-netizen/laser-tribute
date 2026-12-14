import { hostile } from './factions';
import { CONFIG, CREATURES, WEAPONS } from './config';
import { damageTaken } from './combat';
import { chebyshev, unitAt } from './geometry';
import type { GameEvent, GameState, Pos, SpawnerRole, Unit } from './types';
import { visibleGrid } from './vision';

export const isSpawner = (u: Unit): boolean => u.role === 'portal' || u.role === 'egg';

const soldiers = (s: GameState): Unit[] => s.units.filter((u) => u.side === 'player' && u.alive);

/** A free floor tile the squad can see, `near` to `far` tiles from the closest soldier; the mission seed picks it. */
function appearAt(s: GameState): Pos | null {
  const seen = visibleGrid(s, 'player');
  const spots: Pos[] = [];
  s.tiles.forEach((row, y) => row.forEach((tile, x) => {
    if (tile.kind !== 'floor' || !seen[y][x] || unitAt(s, { x, y })) return;
    const d = Math.min(...soldiers(s).map((u) => chebyshev(u.pos, { x, y })));
    if (d >= CREATURES.near && d <= CREATURES.far) spots.push({ x, y });
  }));
  return spots.length ? spots[(s.rngState >>> 0) % spots.length] : null;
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

function addSpawner(s: GameState, role: SpawnerRole, pos: Pos): void {
  const n = s.units.filter((u) => u.id.startsWith('h')).length;
  if (n >= CREATURES.most) return;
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
