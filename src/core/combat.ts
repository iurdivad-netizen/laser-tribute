import { hostile, isAlien, spares } from './factions';
import { ATTACHMENTS, CONFIG, CREATURES, CRIT, GADGETS, ROLES, WEAPONS } from './config';
import { NEIGHBORS_4, distance, inBounds, tileAt } from './geometry';
import { PERK_RULES, hasPerk } from './perks';
import { nextCrit, nextRandom } from './rng';
import type { GameEvent, GameState, Pos, ShotMode, Unit } from './types';
import { canSee } from './vision';

export function isCovered(s: GameState, shooter: Pos, target: Pos): boolean {
  const here = tileAt(s, target);
  if (here.kind === 'door' && here.open) return true;
  const d0 = distance(shooter, target);
  return NEIGHBORS_4.some((o) => {
    const p = { x: target.x + o.x, y: target.y + o.y };
    return inBounds(s, p) && tileAt(s, p).kind === 'wall' && distance(shooter, p) < d0;
  });
}

/** The chance that a hit is critical: 8% snap, 15% aimed, 10 points more with a sightscope. */
export function critChance(shooter: Unit, mode: ShotMode): number {
  return CRIT[mode] + (shooter.attachment === 'scope' ? ATTACHMENTS.scope.crit : 0);
}

/** The accuracy an enemy gains from a living officer of its own side within reach (the officer itself included). */
export function officerAura(s: GameState, shooter: Unit): number {
  if (shooter.side !== 'enemy' || isAlien(shooter)) return 0;
  const near = s.units.some((u) => u.alive && u.role === 'officer' && distance(u.pos, shooter.pos) <= ROLES.officerRadius);
  return near ? ROLES.officerBonus : 0;
}

export function hitChance(s: GameState, shooter: Unit, target: Unit, mode: ShotMode): number {
  const w = WEAPONS[shooter.weapon];
  const weaponAccuracy = mode === 'snap' ? w.snapAccuracy : w.aimedAccuracy;
  const scope = shooter.attachment === 'scope' ? ATTACHMENTS.scope.accuracy : 0;
  const base = Math.min(CONFIG.maxHitChance, weaponAccuracy + shooter.accuracy + scope + officerAura(s, shooter));
  const d = distance(shooter.pos, target.pos);
  const rangeFactor = Math.max(0, 1 - (w.falloff ?? 0.5) * (d / w.range));
  const close = w.closePenalty && d <= w.closePenalty.within ? w.closePenalty.multiplier : 1;
  const cover = isCovered(s, shooter.pos, target.pos) ? CONFIG.coverMultiplier : 1;
  const cloak = target.role === 'riftstalker' && d > CREATURES.riftstalker.cloakRange ? CREATURES.riftstalker.cloak : 1;
  const dodge = hasPerk(target, 'nimble') ? PERK_RULES.dodge : 1;
  return base * rangeFactor * close * cover * cloak * dodge;
}

function missImpact(s: GameState, target: Pos): Pos {
  let ox = Math.floor(nextRandom(s) * 3) - 1;
  const oy = Math.floor(nextRandom(s) * 3) - 1;
  if (ox === 0 && oy === 0) ox = 1;
  return {
    x: Math.min(s.width - 1, Math.max(0, target.x + ox)),
    y: Math.min(s.height - 1, Math.max(0, target.y + oy)),
  };
}

/** The damage a hit does to `target`: armour takes 30% off (rounded in the wearer's favour), never below 1. */
export function damageTaken(target: Unit, raw: number): number {
  if (target.gadget !== 'armour') return raw;
  return Math.max(1, raw - Math.floor((raw * GADGETS.armour.reductionPct) / 100));
}

export function fireShot(
  s: GameState,
  shooter: Unit,
  target: Unit,
  mode: ShotMode,
  events: GameEvent[],
): void {
  shooter.ammo -= 1;
  const hit = nextRandom(s) < hitChance(s, shooter, target, mode);
  let damage = 0;
  let crit = false;
  let impact: Pos = { ...target.pos };
  if (hit) {
    const raw = WEAPONS[shooter.weapon].damage;
    crit = nextCrit(s) < critChance(shooter, mode);
    damage = damageTaken(target, crit ? Math.floor(raw * CRIT.multiplier) : raw);
    target.hp = Math.max(0, target.hp - damage);
  } else {
    impact = missImpact(s, target.pos);
  }
  events.push({
    type: 'shot',
    unitId: shooter.id,
    targetId: target.id,
    mode,
    hit,
    crit,
    damage,
    from: { ...shooter.pos },
    impact,
  });
  if (hit && target.hp <= 0) {
    target.alive = false;
    if (hostile(shooter, target)) shooter.kills += 1;
    events.push({ type: 'died', unitId: target.id, at: { ...target.pos } });
  }
}

/** One shot action: `burst` rounds (default 1), each its own roll; stops at an empty magazine or a dead target. */
export function fireBurst(s: GameState, shooter: Unit, target: Unit, mode: ShotMode, events: GameEvent[]): void {
  const rounds = WEAPONS[shooter.weapon].burst ?? 1;
  for (let i = 0; i < rounds; i++) {
    if (shooter.ammo < 1 || !target.alive) break;
    fireShot(s, shooter, target, mode, events);
  }
}

/** Alerted units on the other side fire one snap shot at a mover they can see, once per turn per target. */
export function applyReactionFire(s: GameState, mover: Unit, events: GameEvent[]): void {
  for (const o of s.units) {
    if (!mover.alive) return;
    if (!o.alive || !o.alert || !hostile(o, mover) || spares(s, o, mover)) continue;
    const w = WEAPONS[o.weapon];
    if (o.ap < w.snapAp) continue;
    if (o.ammo < 1) continue;
    if (distance(o.pos, mover.pos) > w.range) continue;
    if (!canSee(s, o, mover.pos)) continue;
    const key = `${o.id}>${mover.id}`;
    if (s.reacted.includes(key)) continue;
    s.reacted.push(key);
    o.ap -= w.snapAp;
    fireBurst(s, o, mover, 'snap', events);
    if (o.ap < w.snapAp || o.ammo < 1) o.alert = false;
  }
}
