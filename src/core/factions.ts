import type { GameState, Pos, Unit } from './types';
import { canSee } from './vision';

/** The hybrids, and the portal or egg they come from: a third faction, though they move in the enemy's turn. */
export const isAlien = (u: Unit): boolean =>
  u.role === 'riftstalker' || u.role === 'broodwarden' || u.role === 'portal' || u.role === 'egg';

/** The squad, the enemy soldiers and the hybrids all fight each other. */
export const hostile = (a: Unit, b: Unit): boolean => a.side !== b.side || isAlien(a) !== isAlien(b);

/** Can `unit`'s own faction see `pos`? */
export const seenByFaction = (s: GameState, unit: Unit, pos: Pos): boolean =>
  s.units.some((u) => u.alive && !hostile(unit, u) && canSee(s, u, pos));
