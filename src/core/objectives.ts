import { isAlien, isCaptive, isInert } from './factions';
import { CONFIG } from './config';
import { chebyshev, unitAt } from './geometry';
import { hasLineOfSight } from './vision';
import type { Bonus } from './world/bonus';
import type { GameEvent, GameState, ObjectiveKind, Pos, Unit } from './types';

/** How many turns a defence has to last. */
export const HOLD_TURNS = 8;
const GENERATOR_HP = 80;
/** A freed prisoner is out this close to where the squad came in. */
export const EXIT_RADIUS = 2;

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

/** Someone or something on the map that is not one of its fighters. */
const bystander = (id: string, name: string, role: 'generator' | 'captive', pos: Pos, hp: number): Unit => ({
  id, name, side: 'enemy', role, pos, facing: 4, hp, maxHp: hp, ap: 0, maxAp: 0, weapon: 'pistol', ammo: 0, clips: 0,
  grenades: 0, throwable: 'frag', apPenalty: 0, alive: true, alert: false, accuracy: 0, rank: '', kills: 0, gadget: null,
  attachment: null, patrol: [], patrolIndex: 0,
});

/** What a region fight adds to the generated map. */
export interface StoryRules {
  defense?: boolean;
  objective?: ObjectiveKind;
  /** The enemy commander's officer who holds the place. */
  officer?: { name: string; hp: number };
  /** Who a rescue is for. */
  prisoner?: string;
  bonus?: Bonus;
}

/** Turns a freshly created mission into the story fight `rules` describes. */
export function prepareStoryMission(s: GameState, rules: StoryRules): void {
  if (rules.defense) s.assault = true;
  s.mopUp = true;
  if (rules.bonus?.kind === 'fast') s.bonusTurns = rules.bonus.turns;
  if (rules.officer) {
    const officer = officerOf(s);
    if (officer) Object.assign(officer, { role: 'officer', name: rules.officer.name, hp: rules.officer.hp, maxHp: rules.officer.hp });
  }
  if (rules.objective) setObjective(s, rules.objective, rules.prisoner);
}

/** The enemy in charge: an officer if there is one, else a soldier. The officer takes over the post farthest from the squad. */
function officerOf(s: GameState): Unit | undefined {
  const enemies = living(s, 'enemy').filter((u) => !isAlien(u) && !isInert(u));
  const officers = enemies.filter((u) => u.role === 'officer');
  // one already given his name stays the one in charge
  const named = officers.find((u) => u.name !== u.id.toUpperCase());
  if (named) return named;
  const farthest = (units: Unit[]): Unit | undefined => [...units].sort((a, b) => away(s, b.pos) - away(s, a.pos))[0];
  const deepest = farthest(enemies);
  const officer = farthest(officers) ?? deepest;
  if (officer && deepest && officer !== deepest) {
    const post = ({ pos, facing, patrol, patrolIndex }: Unit) => ({ pos, facing, patrol, patrolIndex });
    const [near, far] = [post(officer), post(deepest)];
    Object.assign(officer, far);
    Object.assign(deepest, near);
  }
  return officer;
}

/** Gives a fresh story mission its goal. Without one, or with nowhere to put a generator or a prisoner, the squad has to kill everyone. */
export function setObjective(s: GameState, kind: ObjectiveKind, prisoner = 'Prisoner'): void {
  if (kind === 'hold') {
    s.objective = { kind, turns: HOLD_TURNS };
  } else if (kind === 'officer') {
    const target = officerOf(s);
    if (!target) return;
    target.role = 'officer';
    s.objective = { kind, target: target.id };
  } else {
    const pos = generatorSpot(s);
    if (!pos) return;
    if (kind === 'rescue') {
      const exit = { ...living(s, 'player')[0].pos };
      s.units.push(bystander('c1', prisoner, 'captive', pos, CONFIG.soldierHp));
      s.objective = { kind, target: 'c1', exit };
    } else {
      s.units.push(bystander('g1', 'Generator', 'generator', pos, GENERATOR_HP));
      s.objective = { kind, target: 'g1' };
    }
  }
  markTargets(s);
}

/** A soldier who steps next to the captive frees him: he joins the squad, unarmed, and can walk from the next turn on. */
export function freeCaptive(s: GameState, by: Unit, events: GameEvent[]): void {
  if (by.side !== 'player' || !by.alive) return;
  const captive = s.units.find((u) => u.alive && isCaptive(u) && chebyshev(u.pos, by.pos) <= 1 && hasLineOfSight(s, by.pos, u.pos));
  if (!captive) return;
  captive.side = 'player';
  captive.maxAp = CONFIG.maxAp;
  events.push({ type: 'freed', unitId: captive.id, at: { ...captive.pos } });
}

/** The prisoner of this mission, alive: freed, or left behind on a map with no enemy left. */
export const rescued = (s: GameState): Unit | undefined => s.units.find((u) => u.role === 'captive' && u.alive);

/** Whether the mission's goal has been reached, with or without enemies left standing. */
export function objectiveMet(s: GameState): boolean {
  const o = s.objective;
  if (!o) return false;
  if (o.kind === 'hold') return s.turn === 'player' && s.turnNumber > o.turns && living(s, 'player').length > 0;
  const target = s.units.find((u) => u.id === o.target);
  if (o.kind === 'rescue') return !!target?.alive && target.side === 'player' && chebyshev(target.pos, o.exit) <= EXIT_RADIUS;
  return target?.alive === false;
}

/** What the player always sees as scanner blips: the target of the mission, and the last two enemies of a story fight. */
export function markTargets(s: GameState): void {
  if (!s.mopUp) return;
  const enemies = living(s, 'enemy');
  const men = enemies.filter((u) => !isInert(u));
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
  const target = s.units.find((u) => u.id === o.target);
  if (o.kind === 'rescue') {
    if (!target?.alive) return 'KILL THEM ALL';
    return target.side === 'player' ? 'WALK PRISONER OUT' : 'FREE THE PRISONER';
  }
  if (o.kind === 'sabotage') return 'WRECK THE GENERATOR';
  return target && target.name !== target.id.toUpperCase() ? `KILL ${target.name.toUpperCase()}` : 'KILL THE OFFICER';
}
