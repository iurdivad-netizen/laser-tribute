import { PERKS, PERK_PAIRS } from '../perks';
import { RANKS, rankFor } from '../ranks';
import type { PerkId } from '../types';
import type { Scene, SceneChoice } from './story';
import type { PoolSoldier, World } from './world';

/** The scene id of a perk choice; like the banter it is never recorded in `World.seen`. */
export const PERK_ID = 'perk';

/** How many perks a soldier's rank allows: one for each rank above Rookie. */
export const perksEarned = (s: Pick<PoolSoldier, 'kills' | 'trained'>): number => RANKS.indexOf(rankFor(s.kills + s.trained));

const owed = (w: World): PoolSoldier | undefined =>
  w.status === 'active' ? w.soldiers.find((s) => (s.perks?.length ?? 0) < perksEarned(s)) : undefined;

/** The choice for the first soldier with a perk to pick, or null. */
export function perkScene(w: World): Scene | null {
  const s = owed(w);
  if (!s) return null;
  const step = s.perks?.length ?? 0;
  const say = (text: string) => ({ by: [s.name], as: s.name, text });
  const option = (id: PerkId): SceneChoice => ({
    label: `${PERKS[id].name}: ${PERKS[id].effect}`,
    effect: {},
    reply: [say(`${PERKS[id].name} it is. You will not regret it.`)],
  });
  const [a, b] = PERK_PAIRS[step];
  return { id: PERK_ID, when: () => true, lines: [say(`${RANKS[step + 1].name}. I have earned something for that. What should I work on?`)], choice: [option(a), option(b)] };
}

/** Takes the option for the soldier `perkScene` asks about. */
export function takePerk(w: World, option: 0 | 1): World {
  const s = owed(w);
  if (!s) throw new Error('no perk to take');
  const perks = [...(s.perks ?? []), PERK_PAIRS[s.perks?.length ?? 0][option]];
  return { ...w, soldiers: w.soldiers.map((x) => (x === s ? { ...x, perks } : x)) };
}
