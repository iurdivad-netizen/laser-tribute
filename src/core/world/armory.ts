import { isSquad } from '../factions';
import { ATTACHMENTS, GADGETS, THROWABLES, WEAPONS, WEAPON_IDS } from '../config';
import type { GearRules } from '../gear';
import {
  LOADOUT, attachmentPrice, clipPrice, gadgetPrice, throwablePrice, weaponPrice, type Loadout,
} from '../loadout';
import { addStash, lootFrom } from '../loot';
import { STASH_KEYS, coverage, emptyStash, throwableKey, type Stash, type StashKey } from '../stash';
import type { GameState, StockWeaponId, WeaponId } from '../types';
import { BASE_RULES, levelsOf, storyGearRules, unlocksOf } from './base';
import { rewards, type World } from './world';

/** The weapons enemies carry that the squad can lack: loot of these kinds can be studied. */
export const STUDYABLE: readonly string[] = ['shotgun', 'smg', 'sniper'];

/** What the workshop can build (every stored item, in the market's order), and how many days each takes. Labs do not shorten it. */
export const BUILD_DAYS: Partial<Record<StashKey, number>> = {
  rifle: 2, shotgun: 2, smg: 3, sniper: 4, grenade: 1, smoke: 1, flash: 1, incendiary: 1, clip: 1, medkit: 1, armour: 2, scanner: 2, scope: 2,
};

/** The items the workshop lists, in order. */
export const BUILD_KEYS = Object.keys(BUILD_DAYS) as StashKey[];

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

/** The share off market prices: the allies' share up to its cap, and on top of it the held market regions'. */
export function alliedDiscount(w: World): number {
  const allies = w.regions.filter((r) => r.holder === 'allied').length;
  // rounded so five allies are exactly 0.15
  const off = Math.min(BASE_RULES.maxDiscount, BASE_RULES.alliedDiscount * allies) + BASE_RULES.alliedDiscount * rewards(w, 'market');
  return Math.round(off * 100) / 100;
}

/** The story's price rules for this world. */
export const storyRulesOf = (w: World): GearRules => storyGearRules(w.research.done, alliedDiscount(w));

/** Weapons carried in the armory; pistols are standard issue and are never stored. */
const STORED_WEAPONS: readonly StockWeaponId[] = WEAPON_IDS.filter((id) => id !== 'pistol');
const isStoredWeapon = (key: StashKey): boolean => (STORED_WEAPONS as readonly string[]).includes(key);

/** The armory's space: every stored item takes one, whatever it is. */
export const armorySpace = (done: readonly string[]): number =>
  BASE_RULES.armory.space + BASE_RULES.armory.spacePerLevel * levelsOf(done).armory;

/** The space the stored items take; pistols are never stored. */
export const spaceUsed = (s: Stash): number => STASH_KEYS.reduce((sum, key) => sum + (key === 'pistol' ? 0 : s[key]), 0);

export const weaponCount = (s: Stash): number => STORED_WEAPONS.reduce((sum, id) => sum + s[id], 0);

/** The space held for the workshop's running job, so its delivery always fits and never sells anything unannounced. */
const held = (w: World): number => (w.production ? 1 : 0);

/** The space taken: the stored items and the workshop's running job. */
export const spaceTaken = (w: World): number => spaceUsed(w.stash) + held(w);

/** Whether the armory can take one more of this item (never a pistol). */
export const hasRoom = (w: World, key: StashKey): boolean => key !== 'pistol' && spaceTaken(w) < armorySpace(w.research.done);

/** Whether studying loot of this kind would still help: a studyable weapon not researched, running or studied. */
export function canStillStudy(w: World, key: StashKey): boolean {
  const { done, active, studied } = w.research;
  return STUDYABLE.includes(key) && !done.includes(key) && active?.node !== key && !studied.includes(key);
}

export const canStudy = (w: World, key: StashKey): boolean =>
  w.status === 'active' && canStillStudy(w, key) && w.stash[key] > 0;

/** Takes one recovered weapon apart: its research then costs less and needs no prerequisite. Throws unless `canStudy`. */
export function study(w: World, key: StashKey): World {
  if (!canStudy(w, key)) throw new Error(`cannot study ${key}`);
  return {
    ...w,
    stash: { ...w.stash, [key]: w.stash[key] - 1 },
    research: { ...w.research, studied: [...w.research.studied, key] },
  };
}

/**
 * Sells what the armory cannot hold: every pistol, then whatever is over the space, cheapest first (one copy of a weapon
 * that can still be studied is kept).
 */
export function trimArmory(w: World, stash: Stash): { stash: Stash; sold: Stash; credits: number } {
  const kept: Stash = { ...stash };
  const sold = emptyStash();
  let credits = 0;
  const sell = (key: StashKey, n: number) => {
    kept[key] -= n;
    sold[key] += n;
    credits += n * salePrice(key);
  };
  sell('pistol', kept.pistol);
  const cheapest = STASH_KEYS.filter((k) => k !== 'pistol').sort((a, b) => salePrice(a) - salePrice(b));
  // an older save may hold more than the space: it keeps that, and only gains past it are sold
  const space = Math.max(armorySpace(w.research.done), spaceTaken(w));
  for (const key of cheapest) {
    const over = spaceUsed(kept) + held(w) - space;
    if (over <= 0) break;
    sell(key, Math.max(0, Math.min(over, kept[key] - (canStillStudy(w, key) ? 1 : 0))));
  }
  return { stash: kept, sold, credits };
}

export interface Settlement {
  /** The armory after the mission. */
  stash: Stash;
  /** What the dead enemies yielded (nothing after a defeat). */
  loot: Stash;
  /** What did not fit and was sold, and for how much. */
  sold: Stash;
  saleCredits: number;
  /** Deployed gear that did not come back because the mission was lost. */
  lost: Stash;
}

/** Everything the squad took into the mission, as stored items: no pistols, and no clip beyond the spares. */
function deployedGear(used: Loadout): Stash {
  const out = emptyStash();
  for (const s of used) {
    if (s.weapon !== 'pistol') out[s.weapon] += 1;
    out[throwableKey(s.throwable ?? 'frag')] += s.grenades;
    out.clip += Math.max(0, s.clips - 1);
    if (s.gadget) out[s.gadget] += 1;
    if (s.attachment) out[s.attachment] += 1;
  }
  return out;
}

/** What the squad brings home from a won mission, a fallen soldier's gear included. */
function returnedGear(used: Loadout, finished: GameState): Stash {
  const out = emptyStash();
  const squad = finished.units.filter(isSquad).slice(0, used.length);
  // A swapped-out deployed weapon comes back, and one passed between soldiers counts once.
  // shortcut: undercounts by one if a soldier drops a weapon of kind k while another picks a second k off the ground.
  for (const id of STORED_WEAPONS) {
    out[id] = Math.max(used.filter((s) => s.weapon === id).length, squad.filter((u) => u.weapon === id).length);
  }
  for (const u of squad) {
    out[throwableKey(u.throwable)] += u.grenades;
    out.clip += Math.max(0, u.clips - 1);
    if (u.gadget) out[u.gadget] += 1;
    if (u.attachment) out[u.attachment] += 1;
  }
  return out;
}

/** The armory after a finished mission fought with `used`; `w` is the world as it was before the mission. */
export function settleGear(w: World, used: Loadout, finished: GameState): Settlement {
  // What the armory did not lend out. The rest of the kit was bought for this mission and travels with it.
  const home: Stash = { ...w.stash };
  coverage(used, w.stash).forEach((c, i) => {
    const s = used[i];
    if (c.weapon) home[s.weapon] -= 1;
    home[throwableKey(s.throwable ?? 'frag')] -= c.grenades;
    home.clip -= c.clips;
    if (c.gadget && s.gadget) home[s.gadget] -= 1;
    if (c.attachment && s.attachment) home[s.attachment] -= 1;
  });
  if (finished.status !== 'won') {
    return { stash: home, loot: emptyStash(), sold: emptyStash(), saleCredits: 0, lost: deployedGear(used) };
  }
  const loot = lootFrom(finished);
  const { stash, sold, credits } = trimArmory(w, addStash(addStash(home, returnedGear(used, finished)), loot));
  return { stash, loot, sold, saleCredits: credits, lost: emptyStash() };
}

/** What the armory screen lists: everything it can hold. */
export const ARMORY_KEYS: readonly StashKey[] = STASH_KEYS.filter((k) => k !== 'pistol');

/** What one item costs in the market now: the same price as on the equipment screen. */
export function marketPrice(w: World, key: StashKey): number {
  const rules = storyRulesOf(w);
  switch (key) {
    case 'rifle':
    case 'pistol':
    case 'shotgun':
    case 'smg':
    case 'sniper':
      return weaponPrice(key, rules);
    case 'grenade':
      return throwablePrice({ throwable: 'frag' }, rules);
    case 'smoke':
    case 'flash':
    case 'incendiary':
      return throwablePrice({ throwable: key }, rules);
    case 'medkit':
    case 'armour':
    case 'scanner':
      return gadgetPrice(key, rules);
    case 'scope':
      return attachmentPrice('scope', rules);
    case 'clip':
      return clipPrice(rules);
  }
}

export const canBuy = (w: World, key: StashKey): boolean =>
  w.status === 'active' && hasRoom(w, key) && w.credits >= marketPrice(w, key);

export const canSell = (w: World, key: StashKey): boolean => w.status === 'active' && w.stash[key] > 0;

export function buy(w: World, key: StashKey): World {
  if (!canBuy(w, key)) throw new Error(`cannot buy ${key}`);
  return { ...w, credits: w.credits - marketPrice(w, key), stash: { ...w.stash, [key]: w.stash[key] + 1 } };
}

export function sell(w: World, key: StashKey): World {
  if (!canSell(w, key)) throw new Error(`cannot sell ${key}`);
  return { ...w, credits: Math.min(999999, w.credits + salePrice(key)), stash: { ...w.stash, [key]: w.stash[key] - 1 } };
}

/** Weapons, armour and the scope last; grenades, clips, medkits and scanners are used up. */
const isDurable = (key: StashKey): boolean => isStoredWeapon(key) || key === 'armour' || key === 'scope';

export const buildPrice = (key: StashKey): number =>
  Math.max(1, Math.round(basePrice(key) * BASE_RULES.prices.build[isDurable(key) ? 'durable' : 'consumable']));

/** Whether the lab has this item: rifles, frags, medkits and clips count from the start. */
export function isResearched(w: World, key: StashKey): boolean {
  if (key === 'clip') return true;
  const u = unlocksOf(w.research.done);
  const throwables = u.throwables.map((t) => throwableKey(t));
  return ([...u.weapons, ...throwables, ...u.gadgets, ...u.attachments] as readonly string[]).includes(key);
}

export const canBuild = (w: World, key: StashKey): boolean =>
  w.status === 'active' && Object.hasOwn(BUILD_DAYS, key) && isResearched(w, key) && w.production === null
  && w.credits >= buildPrice(key) && hasRoom(w, key);

/** Pays for one item and puts the workshop to work on it. Throws unless `canBuild`. The credits are not refunded. */
export function startBuild(w: World, key: StashKey): World {
  if (!canBuild(w, key)) throw new Error(`cannot build ${key}`);
  return { ...w, credits: w.credits - buildPrice(key), production: { item: key, daysLeft: BUILD_DAYS[key]! } };
}

/** Paid for winning a mission on a map of this type. */
export const missionPay = (type: number): number => BASE_RULES.pay.base + BASE_RULES.pay.perType * type;
