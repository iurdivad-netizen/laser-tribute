import { isSpawner } from './creatures';
import { chebyshev, unitAt } from './geometry';
import type { GameState, ObjectiveKind, Pos, Unit } from './types';

/** How many turns a defence has to last. */
export const HOLD_TURNS = 8;
const GENERATOR_HP = 80;

const living = (s: GameState, side: Unit['side']): Unit[] => s.units.filter((u) => u.side === side && u.alive);

/** How far `p` is from the nearest soldier. */
const away = (s: GameState, p: Pos): number => Math.min(...living(s, 'player').map((u) => chebyshev(u.pos, p)));

/** An open spot in a room, as far from the squad as there is: all eight neighbours are floor, so it shuts no route. */
function generatorSpot(s: GameState): Pos | null {
  let best: Pos | null = null;
  s.tiles.forEach((row, y) => row.forEach((_, x) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const at = { x: x + dx, y: y + dy };
        if (s.tiles[at.y]?.[at.x]?.kind !== 'floor' || unitAt(s, at) || s.items.some((i) => i.pos.x === at.x && i.pos.y === at.y)) return;
        // a guard cannot finish a patrol that ends on the machine
        if (s.units.some((u) => u.patrol.some((p) => p.x === at.x && p.y === at.y))) return;
      }
    }
    if (!best || away(s, { x, y }) > away(s, best)) best = { x, y };
  }));
  return best;
}

/** Gives a fresh story mission its goal. Without one, or with nowhere to put a generator, the squad has to kill everyone. */
export function setObjective(s: GameState, kind: ObjectiveKind): void {
  if (kind === 'hold') {
    s.objective = { kind, turns: HOLD_TURNS };
  } else if (kind === 'officer') {
    const enemies = living(s, 'enemy').filter((u) => !isSpawner(u));
    const officers = enemies.filter((u) => u.role === 'officer');
    const target = [...(officers.length ? officers : enemies)].sort((a, b) => away(s, b.pos) - away(s, a.pos))[0];
    if (!target) return;
    target.role = 'officer';
    s.objective = { kind, target: target.id };
  } else {
    const pos = generatorSpot(s);
    if (!pos) return;
    s.units.push({
      id: 'g1', name: 'Generator', side: 'enemy', role: 'generator', pos, facing: 4,
      hp: GENERATOR_HP, maxHp: GENERATOR_HP, ap: 0, maxAp: 0, weapon: 'pistol', ammo: 0, clips: 0, grenades: 0,
      throwable: 'frag', apPenalty: 0, alive: true, alert: false, accuracy: 0, rank: '', kills: 0, gadget: null,
      attachment: null, patrol: [], patrolIndex: 0,
    });
    s.objective = { kind, target: 'g1' };
  }
  markTargets(s);
}

/** Whether the mission's goal has been reached, with or without enemies left standing. */
export function objectiveMet(s: GameState): boolean {
  const o = s.objective;
  if (!o) return false;
  if (o.kind === 'hold') return s.turn === 'player' && s.turnNumber > o.turns && living(s, 'player').length > 0;
  return s.units.some((u) => u.id === o.target && !u.alive);
}

/** What the player always sees as scanner blips: the target of the mission, and the last two enemies of a story fight. */
export function markTargets(s: GameState): void {
  if (!s.mopUp) return;
  const enemies = living(s, 'enemy');
  const men = enemies.filter((u) => u.role !== 'generator');
  if (men.length <= 2) s.scanned = men.map((u) => ({ ...u.pos }));
  const o = s.objective;
  if (!o || o.kind === 'hold') return;
  const target = enemies.find((u) => u.id === o.target);
  if (target && !s.scanned.some((p) => p.x === target.pos.x && p.y === target.pos.y)) s.scanned.push({ ...target.pos });
}

export function objectiveText(s: GameState): string {
  const o = s.objective;
  if (!o) return '';
  if (o.kind === 'hold') return `HOLD: ${Math.min(s.turnNumber, o.turns)} OF ${o.turns}`;
  return o.kind === 'officer' ? 'KILL THE OFFICER' : 'WRECK THE GENERATOR';
}
