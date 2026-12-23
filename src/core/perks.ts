import type { PerkId, Unit } from './types';

export interface Perk {
  name: string;
  /** What it does, short enough for a choice button. */
  effect: string;
}

export const PERKS: Record<PerkId, Perk> = {
  quick: { name: 'QUICK HANDS', effect: 'RELOAD FOR 5 AP' },
  keen: { name: 'KEEN EYES', effect: 'SEE 2 TILES MORE' },
  medic: { name: 'FIELD MEDIC', effect: 'MEDKITS HEAL 50' },
  nimble: { name: 'NIMBLE', effect: 'SHOTS HIT 15% LESS' },
  deadeye: { name: 'DEADEYE', effect: '+8% ACCURACY' },
  runner: { name: 'RUNNER', effect: '+8 AP' },
};

/** The two perks each rank above Rookie chooses from, in rank order. */
export const PERK_PAIRS: readonly (readonly [PerkId, PerkId])[] = [['quick', 'keen'], ['medic', 'nimble'], ['deadeye', 'runner']];

export const PERK_RULES = { reloadAp: 5, sight: 2, heal: 50, dodge: 0.85, accuracy: 0.08, ap: 8 } as const;

export const hasPerk = (u: Pick<Unit, 'perks'>, id: PerkId): boolean => u.perks?.includes(id) ?? false;

export const perkAccuracy = (perks: readonly PerkId[] = []): number => (perks.includes('deadeye') ? PERK_RULES.accuracy : 0);
export const perkAp = (perks: readonly PerkId[] = []): number => (perks.includes('runner') ? PERK_RULES.ap : 0);

/** Gives a soldier his perks, on top of the stats of his rank. */
export function applyPerks(u: Unit, perks: readonly PerkId[]): void {
  u.perks = [...perks];
  u.accuracy += perkAccuracy(perks);
  u.maxAp += perkAp(perks);
  u.ap = u.maxAp;
}
