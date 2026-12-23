import { isSquad } from '../factions';
import type { ObjectiveKind } from '../types';
import { CAMPAIGN, soldierName, type RosterSoldier } from '../campaign';
import type { Loadout } from '../loadout';
import { addStash } from '../loot';
import { stashOf, type Stash, type StashKey } from '../stash';
import { seededRandom } from '../rng';
import type { GameState, PerkId } from '../types';
import { rescued } from '../objectives';
import { bonusFor, bonusMet, bonusPay, type Bonus } from './bonus';
import { officerFor } from './commander';
import { recruitName } from './names';
import { CONFIG } from '../config';
import { RANKS, rankFor } from '../ranks';
import { BASE_RULES, bedCount, levelsOf } from './base';
import { missionPay, settleGear, trimArmory } from './armory';
import { autoSquad, deployed } from './barracks';
import { DAYS, DIFFICULTIES, type DifficultyId } from './difficulty';
import {
  CAPITAL_GATES, CAPITAL_REGION, CAPITAL_REGIONS, CAPITAL_UNLOCK, PLANET_VERSION, REGIONS, missionDifficulty, type Reward,
} from './planet';

export type Holder = 'enemy' | 'player' | 'allied' | 'neutral' | 'wild';

/** The saved, changing part of one region (names, links and maps live in `REGIONS`). */
export interface RegionState {
  holder: Holder;
  garrison: number;
  visited: boolean;
  /** How many times the squad has fought here; feeds the mission seed. */
  attempts: number;
}

export type WorldStatus = 'active' | 'won' | 'lost';

/** A soldier in the barracks. `trained` is rank-only training; `daysLeft` is 0 when ready. */
export interface PoolSoldier {
  name: string;
  kills: number;
  trained: number;
  status: 'ready' | 'training' | 'wounded';
  daysLeft: number;
  /** Current HP, only while hurt. A wounded soldier from an older save has none and just counts days down. */
  hp?: number;
  /** One for each promotion the player has answered, in rank order. */
  perks?: PerkId[];
}

export const maxHpOf = (s: Pick<PoolSoldier, 'kills' | 'trained'>): number =>
  CONFIG.soldierHp + rankFor(s.kills + s.trained).hp;

/** Records a soldier's HP: wounded with the days still needed at this healing rate, or ready at full. */
function setHp(s: PoolSoldier, hp: number, perDay: number): void {
  s.daysLeft = Math.ceil(Math.max(0, maxHpOf(s) - hp) / perDay);
  s.status = s.daysLeft > 0 ? 'wounded' : 'ready';
  if (s.daysLeft > 0) s.hp = hp;
  else delete s.hp;
}

/** Losing a clinic slows everyone's healing, so the days still shown have to be worked out again. */
const restateDays = (w: World): void => {
  for (const s of w.soldiers) if (s.hp !== undefined) setHp(s, s.hp, healRate(w));
};

export interface World {
  planetVersion: number;
  seed: number;
  difficulty: DifficultyId;
  day: number;
  status: WorldStatus;
  regions: RegionState[];
  /** The credit stockpile: income arrives daily, kit, research and hiring spend it. */
  credits: number;
  /** Finished research ids, the one project in progress (one at a time) and the nodes helped by studied loot. */
  research: { done: string[]; active: { node: string; daysLeft: number } | null; studied: string[] };
  /** The one workshop job in progress. */
  production: { item: StashKey; daysLeft: number } | null;
  /** Everyone in the barracks, including those training or wounded. */
  soldiers: PoolSoldier[];
  /** The names picked for the next mission (at most four, all ready); loaned mercenaries fill the rest. */
  squad: string[];
  fallen: RosterSoldier[];
  namesUsed: number;
  stash: Stash;
  /** Ids of the story scenes already shown (each plays once). */
  seen: string[];
  /** The option taken (0 or 1) in each scene that had a choice. */
  chosen: Record<string, 0 | 1>;
  /** Ids of the mission banter already heard, oldest first. */
  heard: string[];
  /** Wins (positive) or losses (negative) in a row. */
  streak: number;
  /** A counterattack waiting for the player's answer: the region under attack and the day it came. */
  assault?: { region: number; day: number };
}

/** What the tactical game needs to play one region fight. */
export interface MissionSpec {
  region: number;
  type: number;
  variation: number;
  difficulty: number;
  enemyLevel: number;
  seed: number;
  /** Holding a region against a counterattack, not taking one. */
  defense?: boolean;
  objective?: ObjectiveKind;
  /** The named officer who holds the place. */
  officer?: { name: string; hp: number };
  /** Who is held there, on a rescue. */
  prisoner?: string;
  /** An optional goal that pays extra. */
  bonus?: Bonus;
}

/** A deterministic positive 31-bit seed from numbers (world seed, region, attempt). */
export function missionSeed(...parts: number[]): number {
  let h = 0x9e3779b1;
  for (const p of parts) h = Math.imul(h ^ (p | 0), 0x85ebca6b) ^ (h >>> 13);
  return (h >>> 1) || 1;
}

const HOLDER_AT_START = { start: 'player', enemy: 'enemy', neutral: 'neutral', wild: 'wild' } as const;

export function newWorld(seed: number, difficulty: DifficultyId): World {
  return {
    planetVersion: PLANET_VERSION,
    seed,
    difficulty,
    day: 0,
    status: 'active',
    regions: REGIONS.map((r) => ({ holder: HOLDER_AT_START[r.kind], garrison: r.garrison, visited: false, attempts: 0 })),
    credits: BASE_RULES.startCredits,
    research: { done: [], active: null, studied: [] },
    production: null,
    soldiers: Array.from({ length: CAMPAIGN.rosterSize }, (_, i) => ({
      name: soldierName(i), kills: 0, trained: 0, status: 'ready' as const, daysLeft: 0,
    })),
    squad: Array.from({ length: CAMPAIGN.rosterSize }, (_, i) => soldierName(i)),
    fallen: [],
    namesUsed: CAMPAIGN.rosterSize,
    stash: stashOf({ rifle: BASE_RULES.armory.startRifles }),
    seen: [],
    chosen: {},
    heard: [],
    streak: 0,
  };
}

const count = (w: World, ...holders: Holder[]): number => w.regions.filter((r) => holders.includes(r.holder)).length;

/** Regions the squad holds. */
export const regionsHeld = (w: World): number => count(w, 'player');

/** Regions that pay income: held and allied. */
export const incomeRegions = (w: World): number => count(w, 'player', 'allied');

/** How many of the regions held give this reward. */
export const rewards = (w: World, reward: Reward): number =>
  REGIONS.filter((r) => r.reward === reward && w.regions[r.id].holder === 'player').length;

/** HP a hurt soldier regains each day: the hospital's rate, plus 2 for each clinic held. */
export const healRate = (w: World): number =>
  BASE_RULES.healPerDay[levelsOf(w.research.done).hospital] + 2 * rewards(w, 'clinic');

/** The share the works held take off research prices. */
export const researchOff = (w: World): number => Math.min(0.4, 0.1 * rewards(w, 'works'));

/** Credits earned per day: every held or allied region pays the preset's rate plus one per supply-contracts level, and income regions 3 more. */
export const incomePerDay = (w: World): number =>
  incomeRegions(w) * (DIFFICULTIES[w.difficulty].income + levelsOf(w.research.done).contracts) + 3 * rewards(w, 'income');

/** Credits paid out per day: the base keeps the first few soldiers for nothing. */
export const wagesPerDay = (w: World): number =>
  BASE_RULES.wage * Math.max(0, w.soldiers.length - BASE_RULES.freeSoldiers);

/** What a day adds after wages, shown to the player; never below zero. */
export const netIncomePerDay = (w: World): number => Math.max(0, incomePerDay(w) - wagesPerDay(w));

export const capitalOpen = (w: World): boolean =>
  regionsHeld(w) >= CAPITAL_REGIONS && CAPITAL_GATES.filter((g) => w.regions[g].holder === 'player').length >= CAPITAL_UNLOCK;

const valid = (id: number): boolean => Number.isInteger(id) && id >= 0 && id < REGIONS.length;

const touchesFriendly = (w: World, id: number): boolean =>
  REGIONS[id].links.some((l) => w.regions[l].holder === 'player' || w.regions[l].holder === 'allied');

export function canAttack(w: World, id: number): boolean {
  if (w.status !== 'active' || !valid(id)) return false;
  if (w.regions[id].holder !== 'enemy' || !touchesFriendly(w, id)) return false;
  return id !== CAPITAL_REGION || capitalOpen(w);
}

export function canVisit(w: World, id: number): boolean {
  if (w.status !== 'active' || !valid(id)) return false;
  const s = w.regions[id];
  return (s.holder === 'neutral' || (s.holder === 'wild' && !s.visited)) && touchesFriendly(w, id);
}

/** Region ids the squad can attack now, ascending. */
export const attackable = (w: World): number[] => REGIONS.filter((r) => canAttack(w, r.id)).map((r) => r.id);

/** The fight for a region. Throws if the region cannot be attacked now. */
export function missionFor(w: World, id: number): MissionSpec {
  if (!canAttack(w, id)) throw new Error(`cannot attack region ${id}`);
  const r = REGIONS[id];
  const s = w.regions[id];
  const officer = officerFor(w, id);
  return {
    region: id,
    type: r.type,
    variation: r.variation,
    difficulty: missionDifficulty(r, s.garrison),
    enemyLevel: r.type + 1,
    seed: missionSeed(w.seed, id, s.attempts),
    ...(r.objective && { objective: r.objective }),
    ...(r.objective === 'rescue' && { prisoner: recruitName(w) }),
    ...(officer && { officer }),
    ...(id !== CAPITAL_REGION && { bonus: bonusFor(r) }),
  };
}

/**
 * Moves the calendar on day by day. On a growth day every enemy garrison below its cap gains one; on a counterattack
 * day (PRESSURE) the enemy may retake a liberated region, decided by a roll from the world seed and the day.
 */
export function advance(w: World, days: number): World {
  if (!Number.isInteger(days) || days < 0) throw new RangeError(`cannot advance ${days} days`);
  const rules = DIFFICULTIES[w.difficulty];
  let next = clone(w);
  for (let d = w.day + 1; d <= w.day + days; d++) {
    // wages come out of the day's income and the savings, never below zero; the top is the most a save can hold
    next.credits = Math.min(999999, Math.max(0, next.credits + incomePerDay(next) - wagesPerDay(next)));
    const project = next.research.active;
    if (project) {
      project.daysLeft -= 1;
      if (project.daysLeft <= 0) {
        next.research.done.push(project.node);
        next.research.active = null;
      }
    }
    // after the research, so slots added today already count
    const job = next.production;
    if (job) {
      job.daysLeft -= 1;
      if (job.daysLeft <= 0) {
        next.production = null;
        const stocked = trimArmory(next, addStash(next.stash, stashOf({ [job.item]: 1 })));
        next.stash = stocked.stash;
        next.credits = Math.min(999999, next.credits + stocked.credits);
      }
    }
    for (const soldier of next.soldiers) {
      if (soldier.status === 'ready') continue;
      if (soldier.hp !== undefined) {
        const { hospital } = levelsOf(next.research.done);
        setHp(soldier, soldier.hp + healRate(next), healRate(next));
        continue;
      }
      soldier.daysLeft -= 1;
      if (soldier.daysLeft > 0) continue;
      if (soldier.status === 'training') raiseByTraining(soldier, levelsOf(next.research.done).training);
      soldier.status = 'ready';
      soldier.daysLeft = 0;
    }
    if (rules.growthEvery !== null && d % rules.growthEvery === 0) {
      for (const r of REGIONS) {
        const s = next.regions[r.id];
        if (s.holder === 'enemy' && s.garrison < r.garrison + rules.growthCap) s.garrison += 1;
      }
    }
    if (rules.counterEvery !== null && d % rules.counterEvery === 0 && next.status === 'active') {
      next = leaveToGarrison(next); // an attack nobody answered is settled without the squad
      const target = next.status === 'active' ? assaultTarget(next) : null;
      if (target) next.assault = { region: target.id, day: d };
    }
  }
  next.day = w.day + days;
  restateDays(next);
  return next;
}

const enemyNeighbours = (w: World, id: number): number[] => REGIONS[id].links.filter((l) => w.regions[l].holder === 'enemy');

/** The enemy goes for the weakest liberated region that touches its ground: lowest base garrison, then lowest id. */
const assaultTarget = (w: World): (typeof REGIONS)[number] | null =>
  REGIONS
    .filter((r) => w.regions[r.id].holder === 'player' && enemyNeighbours(w, r.id).length > 0)
    .sort((a, b) => a.garrison - b.garrison || a.id - b.id)[0] ?? null;

/** How many enemies come at a region: the biggest enemy garrison next to it. */
export const attackersOf = (w: World, id: number): number =>
  Math.max(0, ...enemyNeighbours(w, id).map((l) => w.regions[l].garrison));

/** Lets the garrison face the pending counterattack alone, with the attack day's roll and the garrisons as they stand now. */
export function leaveToGarrison(w: World): World {
  if (!w.assault) return w;
  const { assault, ...rest } = w;
  return counterattack(rest, seededRandom(missionSeed(w.seed, 1000 + assault.day))());
}

/** The fight to hold the region under attack: its own map, with as many enemies as are coming. */
export function defenseFor(w: World): MissionSpec {
  if (!w.assault) throw new Error('nothing is under attack');
  const r = REGIONS[w.assault.region];
  return {
    region: r.id,
    type: r.type,
    variation: r.variation,
    difficulty: missionDifficulty(r, attackersOf(w, r.id)),
    enemyLevel: r.type + 1,
    seed: missionSeed(w.seed, r.id, w.assault.day),
    defense: true,
    objective: 'hold',
  };
}

/**
 * The enemy tries to retake the region `assaultTarget` picks. It succeeds when `roll` is below attackers / (attackers + defenders), kept between 0.1 and 0.9. A region that
 * falls goes back to the enemy with its base garrison (at least 1). Losing the last held region loses the game.
 */
export function counterattack(w: World, roll: number): World {
  const target = assaultTarget(w);
  if (!target) return w;
  const attackers = attackersOf(w, target.id);
  const chance = Math.min(0.9, Math.max(0.1, attackers / (attackers + target.garrison + 1)));
  if (roll >= chance) return w;
  const next = clone(w);
  next.regions[target.id] = { ...next.regions[target.id], holder: 'enemy', garrison: Math.max(1, target.garrison) };
  if (regionsHeld(next) === 0) next.status = 'lost';
  restateDays(next);
  return next;
}

/** A finished training stint lifts rank (kills plus training) to the next rank step, never past the facility level's cap. */
function raiseByTraining(s: PoolSoldier, level: number): void {
  const cap = level >= 1 ? BASE_RULES.trainCaps[level - 1] : 0;
  const effective = s.kills + s.trained;
  const step = RANKS.map((r) => r.minKills).find((m) => m > effective);
  if (step === undefined) return;
  s.trained += Math.max(0, Math.min(step, cap) - effective);
}

const clone = (w: World): World => ({
  ...w,
  regions: w.regions.map((r) => ({ ...r })),
  research: {
    done: [...w.research.done],
    active: w.research.active ? { ...w.research.active } : null,
    studied: [...w.research.studied],
  },
  production: w.production ? { ...w.production } : null,
  soldiers: w.soldiers.map((r) => ({ ...r })),
  squad: [...w.squad],
  fallen: w.fallen.map((r) => ({ ...r })),
  stash: { ...w.stash },
  seen: [...w.seen],
  chosen: { ...w.chosen },
  heard: [...w.heard],
});

const LOOT_BY_REGION = ['rifle', 'pistol', 'clip'] as const;

/** A wilderness region's find, and the armory after taking it in, with what had to be sold. */
export function visitFind(w: World, id: number): { found: (typeof LOOT_BY_REGION)[number] } & ReturnType<typeof trimArmory> {
  const found = LOOT_BY_REGION[id % 3];
  return { found, ...trimArmory(w, addStash(w.stash, stashOf({ [found]: 1 }))) };
}

/** A neutral settlement becomes an ally; a wilderness yields one stash item, once. Costs days. */
export function visit(w: World, id: number): World {
  if (!canVisit(w, id)) throw new Error(`cannot visit region ${id}`);
  const next = clone(w);
  const s = next.regions[id];
  if (s.holder === 'neutral') {
    s.holder = 'allied';
  } else {
    s.visited = true;
    const found = visitFind(w, id);
    next.stash = found.stash;
    next.credits += found.credits;
  }
  return advance(next, DAYS.visit);
}

/** What a veteran or a freed prisoner leaves instead when the barracks has no bed for them. */
export const NO_BED_CREDITS = 40;
/** The training a freed prisoner has: a Private. */
const PRISONER_TRAINED = 2;

/** A soldier with some training joins the barracks; without a free bed he leaves a gift of credits instead. */
export function enlist(w: World, name: string, trained: number): World {
  if (w.soldiers.length >= bedCount(w.research.done)) return { ...w, credits: Math.min(999999, w.credits + NO_BED_CREDITS) };
  return {
    ...w,
    soldiers: [...w.soldiers, { name, kills: 0, trained, status: 'ready', daysLeft: 0 }],
    namesUsed: w.namesUsed + 1,
  };
}

/**
 * Folds a finished fight into the world. The deployed soldiers' kills go to the pool; a dead soldier is gone for good
 * (a free replacement no longer exists: hire or borrow). The kit and loan fees are paid, the squad's kills pay a bounty
 * and the armory settles the gear. A win pays the mission, sells what does not fit and takes the region (and the game
 * when it is the capital); a loss loses the deployed gear and costs extra days. The game is lost when no region is held.
 */
export function resolve(w: World, spec: MissionSpec, finished: GameState, used: Loadout, kitCost: number): World {
  if (w.status !== 'active') throw new Error('the story is over');
  if (finished.status === 'playing') throw new Error('The mission is not finished');
  const won = finished.status === 'won';
  const { roster, mercs } = deployed(w);
  const players = finished.units.filter(isSquad);
  const next = clone(w);
  next.streak = won ? Math.max(w.streak, 0) + 1 : Math.min(w.streak, 0) - 1;
  let bounty = 0;
  const dead: string[] = [];
  const hurt = new Map<string, number>(); // HP each deployed soldier is missing: a promotion in this fight must not add to it
  roster.forEach((r, i) => {
    const unit = players[i];
    if (!unit) return;
    bounty += BASE_RULES.bounty * unit.kills;
    if (i >= roster.length - mercs) return; // a loaned mercenary leaves no record
    const soldier = next.soldiers.find((x) => x.name === r.name);
    if (!soldier) return;
    soldier.kills += unit.kills;
    if (!unit.alive) dead.push(r.name);
    else if (unit.hp < unit.maxHp) hurt.set(r.name, unit.maxHp - unit.hp);
  });
  // The field hospital: after a win, each dead soldier may be recovered wounded instead of lost.
  const chance = BASE_RULES.hospitalChance[levelsOf(w.research.done).hospital];
  const roll = seededRandom(missionSeed(w.seed, spec.region, w.regions[spec.region].attempts, 77));
  roll();
  roll();
  roll(); // the first values of nearby seeds are alike
  for (const name of dead) {
    const at = next.soldiers.findIndex((x) => x.name === name);
    if (won && roll() < chance) {
      hurt.set(name, Infinity); // comes home on 1 HP
      continue;
    }
    const [gone] = next.soldiers.splice(at, 1);
    next.fallen.push({ name: gone.name, kills: gone.kills, trained: gone.trained });
  }
  const gear = settleGear(w, used, finished);
  const defense = spec.defense === true;
  const pay = won && !defense ? missionPay(spec.type) : 0;
  const bonus = spec.bonus && bonusMet(spec.bonus, finished) ? bonusPay(spec.type) : 0;
  const paid = Math.max(0, next.credits - kitCost - BASE_RULES.mercFee * mercs);
  next.credits = Math.min(999999, paid + bounty + pay + bonus + gear.saleCredits);
  next.stash = gear.stash;
  const region = next.regions[spec.region];
  region.attempts += 1;
  if (defense) {
    delete next.assault;
    if (!won) {
      region.holder = 'enemy';
      region.garrison = Math.max(1, REGIONS[spec.region].garrison);
    }
  } else if (won) {
    region.holder = 'player';
    region.garrison = 0;
    if (spec.region === CAPITAL_REGION) next.status = 'won';
  }
  // the prisoner takes a bed only after the dead have left theirs
  const freed = won && spec.objective === 'rescue' ? rescued(finished) : undefined;
  const home = freed ? enlist(next, freed.name, PRISONER_TRAINED) : next;
  // a defence is fought where the squad stands: no march, and no days lost
  const advanced = advance(home, defense ? 0 : DAYS.attack + (won ? 0 : DAYS.lossPenalty));
  if (advanced.status === 'active' && regionsHeld(advanced) === 0) advanced.status = 'lost';
  // Wounds go on after the march, so the mission's own days heal only those who stayed home.
  for (const s of advanced.soldiers) {
    const missing = hurt.get(s.name);
    if (missing !== undefined) setHp(s, Math.max(1, maxHpOf(s) - missing), healRate(advanced));
  }
  advanced.squad = autoSquad(advanced);
  return advanced;
}

/** Spends 1 or 3 days doing nothing: income, research, training and healing run, and so do the garrisons and counterattacks. */
export function wait(w: World, days: number): World {
  if (w.status !== 'active') throw new Error('the story is over');
  if (w.assault) throw new Error('answer the attack first');
  if (!(BASE_RULES.waitOptions as readonly number[]).includes(days)) throw new RangeError(`cannot wait ${days} days`);
  return advance(w, days);
}
