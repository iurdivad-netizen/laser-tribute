import type { GameState, Pos, Unit } from './types';
import { canSee } from './vision';

/** The hybrids, and the portal or egg they come from: a third faction, though they move in the enemy's turn. */
export const isAlien = (u: Unit): boolean =>
  u.role === 'riftstalker' || u.role === 'broodwarden' || u.role === 'portal' || u.role === 'egg';

/** The prisoner of a rescue, until a soldier reaches him: then he changes side. */
export const isCaptive = (u: Unit): boolean => u.role === 'captive' && u.side === 'enemy';

/** One of the soldiers the player brought, which a freed prisoner is not. */
export const isSquad = (u: Unit): boolean => u.side === 'player' && u.role !== 'captive';

/** On the enemy's side of the map but no fighter: it neither acts nor has to be killed. */
export const isInert = (u: Unit): boolean => u.role === 'generator' || isCaptive(u);

/** The squad, the enemy soldiers and the hybrids all fight each other; nobody fights a captive. */
export const hostile = (a: Unit, b: Unit): boolean =>
  !isCaptive(a) && !isCaptive(b) && (a.side !== b.side || isAlien(a) !== isAlien(b));

/** Hybrids leave the officer of an officer mission alone: that kill has to be the squad's. */
export const spares = (s: GameState, unit: Unit, target: Unit): boolean =>
  isAlien(unit) && s.objective?.kind === 'officer' && s.objective.target === target.id;

/** Can `unit`'s own faction see `pos`? */
export const seenByFaction = (s: GameState, unit: Unit, pos: Pos): boolean =>
  s.units.some((u) => u.alive && !hostile(unit, u) && canSee(s, u, pos));
