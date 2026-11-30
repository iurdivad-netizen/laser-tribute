import type { GameEvent, Unit } from './types';

/** What one unit did and suffered in the mission being played. Not saved: a running mission is not saved either. */
export interface UnitTally {
  shots: number;
  hits: number;
  damageTaken: number;
  /** Ids of squadmates this unit's grenades damaged. */
  hurt: string[];
}

/** By unit id. */
export type Tally = Record<string, UnitTally>;

/** The tally with these events added; the input is left as it was. */
export function addToTally(tally: Tally, events: readonly GameEvent[], units: readonly Unit[]): Tally {
  const next: Tally = { ...tally };
  const of = (id: string): UnitTally => {
    if (!Object.hasOwn(next, id) || next[id] === tally[id]) {
      const old = next[id];
      next[id] = old ? { ...old, hurt: [...old.hurt] } : { shots: 0, hits: 0, damageTaken: 0, hurt: [] };
    }
    return next[id];
  };
  const side = (id: string) => units.find((u) => u.id === id)?.side;
  for (const ev of events) {
    if (ev.type === 'shot') {
      const shooter = of(ev.unitId);
      shooter.shots += 1;
      if (ev.hit) {
        shooter.hits += 1;
        of(ev.targetId).damageTaken += ev.damage;
      }
    } else if (ev.type === 'stab') {
      if (ev.hit) of(ev.targetId).damageTaken += ev.damage;
    } else if (ev.type === 'burned') {
      of(ev.unitId).damageTaken += ev.damage;
    } else if (ev.type === 'grenade') {
      for (const h of ev.hits) {
        if (h.damage <= 0) continue;
        of(h.unitId).damageTaken += h.damage;
        if (h.unitId === ev.unitId || side(h.unitId) !== side(ev.unitId)) continue;
        const thrower = of(ev.unitId);
        if (!thrower.hurt.includes(h.unitId)) thrower.hurt.push(h.unitId);
      }
    }
  }
  return next;
}
