import { isSquad } from '../factions';
import type { GameState } from '../types';
import { missionPay } from './armory';
import type { Region } from './planet';

/** An optional goal of an attack: win within `turns`, or with the whole squad at full health at the end. */
export type Bonus = { kind: 'fast'; turns: number } | { kind: 'unhurt' };

/** An officer can be reached quickly; a prisoner has to be walked back out. */
const turnsFor = (r: Region): number => (r.objective === 'officer' ? 6 : r.objective === 'rescue' ? 18 : 12);

/** Even regions ask for speed, odd ones for a clean fight. */
export const bonusFor = (r: Region): Bonus => (r.id % 2 === 0 ? { kind: 'fast', turns: turnsFor(r) } : { kind: 'unhurt' });

/** Half the mission's pay on top. */
export const bonusPay = (type: number): number => Math.round(missionPay(type) / 2);

export const bonusText = (b: Bonus): string => (b.kind === 'fast' ? `BONUS: IN ${b.turns} TURNS` : 'BONUS: FULL HEALTH');

export function bonusMet(b: Bonus, finished: GameState): boolean {
  if (finished.status !== 'won') return false;
  if (b.kind === 'fast') return finished.turnNumber <= b.turns;
  return finished.units.every((u) => !isSquad(u) || (u.alive && u.hp === u.maxHp));
}
