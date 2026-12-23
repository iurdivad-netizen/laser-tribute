import { applyCommand } from './apply';
import { canShoot, coverStep, isHurt, pickTarget, retreatStep } from './aiscore';
import { CONFIG, ROLES, WEAPONS } from './config';
import { isSpawner } from './creatures';
import { chebyshev, distance, facingFromDelta, inBounds, posEq, tileAt, unitAt } from './geometry';
import { findPath } from './path';
import type { Command, GameEvent, GameState, Pos, Result, Unit } from './types';
import { canSee } from './vision';
import { hostile, isAlien, isInert, seenByFaction, spares } from './factions';

const MAX_COMMANDS_PER_TURN = 500;

/**
 * The next command on the way to `goal`, or null. A hunting goal plans through closed doors: when the
 * next tile is one it returns OpenDoor (the enemy is adjacent to it), and a route that crosses a closed
 * door and is longer than the hunt radius gives no step, so enemies far from the squad stay put.
 */
function stepToward(s: GameState, unit: Unit, goal: Pos, hunting: boolean): Command | null {
  const path = findPath(s, unit.id, goal, { ignoreOccupantAtGoal: true, openDoors: hunting });
  if (!path || path.length === 0) return null;
  const next = path[0];
  if (hunting) {
    const closed = (p: Pos) => {
      const t = tileAt(s, p);
      return t.kind === 'door' && !t.open;
    };
    // too far to go through a door: take the door-free route instead (none means stay put)
    if (!s.assault && unit.role !== 'rusher' && unit.role !== 'broodwarden' && path.length > CONFIG.huntRadius && path.some(closed)) return stepToward(s, unit, goal, false);
    if (closed(next)) {
      return unit.ap >= CONFIG.doorCost ? { type: 'OpenDoor', unitId: unit.id, at: { ...next } } : null;
    }
  }
  return unit.ap >= CONFIG.moveCost ? { type: 'Move', unitId: unit.id, to: next } : null;
}

/**
 * Where a flanker heads: of the eight tiles `flankRadius` around `target` it can reach, the one farthest from the other
 * enemies (the far side), nearer ones winning ties. Null when it is already that close or nothing qualifies, and the
 * flanker then goes straight at the target.
 */
export function flankGoal(s: GameState, unit: Unit, target: Pos): Pos | null {
  if (chebyshev(unit.pos, target) <= ROLES.flankRadius) return null;
  const others = s.units.filter((u) => u.side === 'enemy' && !isAlien(u) && u.alive && u.id !== unit.id);
  if (others.length === 0) return null;
  const cx = others.reduce((a, u) => a + u.pos.x, 0) / others.length;
  const cy = others.reduce((a, u) => a + u.pos.y, 0) / others.length;
  let best: Pos | null = null;
  let bestScore = -Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const p = { x: target.x + dx * ROLES.flankRadius, y: target.y + dy * ROLES.flankRadius };
      if (!inBounds(s, p) || tileAt(s, p).kind !== 'floor' || unitAt(s, p)) continue;
      const path = findPath(s, unit.id, p, { ignoreOccupantAtGoal: false, openDoors: true });
      if (!path) continue;
      const score = Math.hypot(p.x - cx, p.y - cy) - path.length * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

/** Everyone the unit fights, nearest first. */
const nearestFoes = (s: GameState, unit: Unit): Unit[] =>
  s.units.filter((u) => u.alive && !isInert(u) && hostile(unit, u) && !spares(s, unit, u)).sort((a, b) => distance(unit.pos, a.pos) - distance(unit.pos, b.pos));

/** The Broodwarden: claw whoever is beside it, else run at the nearest one it sees, or failing that smells. */
function clawMoves(s: GameState, unit: Unit): Command[] {
  const foes = nearestFoes(s, unit);
  const beside = foes.find((u) => chebyshev(unit.pos, u.pos) === 1);
  // beside a foe but out of claws' AP it stays put
  if (beside) return [{ type: 'Stab', unitId: unit.id, targetId: beside.id }];
  const goal = (foes.find((u) => seenByFaction(s, unit, u.pos)) ?? foes[0])?.pos;
  const step = goal && unit.ap >= CONFIG.doorCost && !posEq(unit.pos, goal) ? stepToward(s, unit, goal, true) : null;
  return step ? [step] : [];
}

function candidates(s: GameState, unit: Unit): Command[] {
  const out: Command[] = [];
  if (isSpawner(unit)) return out; // a portal or an egg only waits
  if (unit.role === 'broodwarden') return clawMoves(s, unit);
  if (unit.ammo < 1 && unit.clips > 0) out.push({ type: 'Reload', unitId: unit.id });
  // no rounds left: it knifes whoever is beside it, and a sniper gives up its post so it cannot plug a corridor
  const dry = unit.ammo < 1 && unit.clips < 1;
  const beside = dry ? nearestFoes(s, unit).find((u) => chebyshev(unit.pos, u.pos) === 1) : undefined;
  if (beside) out.push({ type: 'Stab', unitId: unit.id, targetId: beside.id });
  const targets = s.units.filter((u) => u.alive && !isInert(u) && hostile(unit, u) && !spares(s, unit, u) && seenByFaction(s, unit, u.pos));

  if (targets.length > 0) {
    const target = pickTarget(s, unit, targets)!;
    const w = WEAPONS[unit.weapon];
    // A badly hurt soldier that cannot finish its target this turn gets out of the squad's sight and stays there.
    const falling = isHurt(unit) && !(canShoot(s, unit, target) && w.damage * (w.burst ?? 1) >= target.hp);
    if (falling) {
      const away = retreatStep(s, unit);
      if (away) out.push(away);
    }
    const d = distance(unit.pos, target.pos);
    const sees = canSee(s, unit, target.pos);
    // a flanker keeps closing on the far side until the target is within half its range, instead of stopping to trade shots in the open
    const flanking = unit.role === 'flanker' && !falling && d > w.range / 2 && flankGoal(s, unit, target.pos) !== null;
    if (sees && d <= w.range && !flanking) {
      if (d > 2 && unit.ap >= w.aimedAp) {
        out.push({ type: 'AimedShot', unitId: unit.id, targetId: target.id });
      }
      out.push({ type: 'SnapShot', unitId: unit.id, targetId: target.id });
    }
    if (!sees && !flanking) {
      out.push({
        type: 'Turn',
        unitId: unit.id,
        facing: facingFromDelta(target.pos.x - unit.pos.x, target.pos.y - unit.pos.y),
      });
    }
    const step = !falling && (unit.role !== 'sniper' || dry) && unit.ap >= CONFIG.doorCost ? stepToward(s, unit, (unit.role === 'flanker' && flankGoal(s, unit, target.pos)) || target.pos, true) : null;
    if (step) out.push((step.type === 'Move' && coverStep(s, unit, target.pos, step.to)) || step);
    return out;
  }

  // in a defence a sniper advances too: one posted in a doorway would shut the others out
  if (isHurt(unit) || (unit.role === 'sniper' && !s.assault && !dry)) return out; // a badly hurt soldier stays where it is: no hunting, no patrol; a sniper holds its post
  const patrolGoal = unit.patrol.length > 0 ? unit.patrol[unit.patrolIndex] : null;
  // a hybrid keeps no post and shares no memory: it goes for the nearest foe
  // so do the attackers of a defence
  const goals: [Pos | null, boolean][] = isAlien(unit) || s.assault
    ? [[nearestFoes(s, unit)[0]?.pos ?? null, true]]
    : [[s.enemyMemory, true], [patrolGoal, false]];
  for (const [goal, hunting] of goals) {
    if (!goal || posEq(unit.pos, goal)) continue;
    // a patrol step needs a move; a hunting goal may only need to open a door
    if (unit.ap < (hunting ? CONFIG.doorCost : CONFIG.moveCost)) continue;
    const step = stepToward(s, unit, (hunting && unit.role === 'flanker' && flankGoal(s, unit, goal)) || goal, hunting);
    if (step) {
      out.push(step);
      break;
    }
  }
  return out;
}

/** The next enemy command with the result of applying it, so a caller does not apply it a second time. */
export function aiNextStep(state: GameState): { cmd: Command; result: Result } {
  for (const unit of state.units) {
    if (unit.side !== 'enemy' || !unit.alive || isInert(unit)) continue;
    for (const cmd of candidates(state, unit)) {
      const result = applyCommand(state, cmd);
      if (result.ok) return { cmd, result };
    }
  }
  const cmd: Command = { type: 'EndTurn' };
  return { cmd, result: applyCommand(state, cmd) };
}

export function aiNextCommand(state: GameState): Command {
  return aiNextStep(state).cmd;
}

export function runEnemyTurn(state: GameState): { state: GameState; events: GameEvent[] } {
  let s = state;
  const events: GameEvent[] = [];
  for (let i = 0; i < MAX_COMMANDS_PER_TURN; i++) {
    const { cmd, result: r } = aiNextStep(s);
    if (!r.ok) break;
    s = r.state;
    events.push(...r.events);
    if (cmd.type === 'EndTurn' || s.status !== 'playing') break;
  }
  return { state: s, events };
}
