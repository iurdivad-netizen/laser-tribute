import { ATTACHMENTS, GADGETS, THROWABLES, WEAPONS } from '../config';
import { LOADOUT } from '../loadout';
import type { StashKey } from '../stash';
import { BASE_RULES } from './base';

/** The weapons enemies carry that the squad can lack: loot of these kinds can be studied. */
export const STUDYABLE: readonly string[] = ['shotgun', 'smg', 'sniper'];

/** What the workshop can build, and how many days each takes. Labs do not shorten it. */
export const BUILD_DAYS: Partial<Record<StashKey, number>> = { rifle: 2, shotgun: 2, smg: 3, sniper: 4, armour: 2, scope: 2 };

/** The base price of one stored item, from the config tables. */
export function basePrice(key: StashKey): number {
  switch (key) {
    case 'rifle':
    case 'pistol':
    case 'shotgun':
    case 'smg':
    case 'sniper':
      return WEAPONS[key].price;
    case 'grenade':
      return THROWABLES.frag.price;
    case 'smoke':
    case 'flash':
    case 'incendiary':
      return THROWABLES[key].price;
    case 'medkit':
    case 'armour':
    case 'scanner':
      return GADGETS[key].price;
    case 'scope':
      return ATTACHMENTS.scope.price;
    case 'clip':
      return LOADOUT.prices.clip;
  }
}

export const salePrice = (key: StashKey): number => Math.max(1, Math.round(basePrice(key) * BASE_RULES.prices.sale));
