import { prepareStoryMission } from '../core/objectives';
import { runEnemyTurn } from '../core/ai';
import { generateMission } from '../core/gen';
import { loadoutCost, type Loadout } from '../core/loadout';
import { createMission } from '../core/missions';
import type { GameState } from '../core/types';
import type { DifficultyId } from '../core/world/difficulty';
import { CAPITAL_REGION, REGIONS } from '../core/world/planet';
import {
  attackable, canVisit, incomePerDay, leaveToGarrison, missionFor, newWorld, regionsHeld, researchOff, resolve, visit, visitFind,
  type MissionSpec, type World, type WorldStatus,
} from '../core/world/world';
import {
  STUDYABLE, buildPrice, buy, canBuild, canBuy, canStudy, marketPrice, missionPay, salePrice, sell, settleGear, startBuild,
  storyRulesOf, study, weaponCount,
} from '../core/world/armory';
import { autoSquad, canHire, canTrain, deployed, hire, setSquad, startTraining, STORY_KIT_BUDGET } from '../core/world/barracks';
import { bonusMet, bonusPay } from '../core/world/bonus';
import type { StashKey } from '../core/stash';
import { BASE_RULES, nodeById, researchCost } from '../core/world/base';
import { researchOptions, startResearch } from '../core/world/research';
import { perkScene, takePerk } from '../core/world/promotion';
import { choose, nextScene, see } from '../core/world/story';
import { botTurn, type BotMode } from './bot';
import { TURN_LIMIT, chooseLoadout } from './campaign';

/** Plays one region fight to its end and returns the finished state. */
export type PlayMission = (spec: MissionSpec, world: World, loadout: Loadout) => GameState;

/** The tactical bot: the same loop as `runCampaign`, on the region's generated map; a stuck fight counts as lost. */
export function playWithBot(mode: BotMode = 'basic'): PlayMission {
  return (spec, world, loadout) => {
    const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
    let s = createMission(
      def, spec.seed, deployed(world).roster, loadout, STORY_KIT_BUDGET, world.stash, storyRulesOf(world), spec.enemyLevel,
    );
    prepareStoryMission(s, spec);
    while (s.status === 'playing') {
      if (s.turnNumber > TURN_LIMIT) {
        s = { ...s, status: 'lost' };
        break;
      }
      s = botTurn(s, mode);
      if (s.status === 'playing' && s.turn === 'enemy') s = runEnemyTurn(s).state;
    }
    return s;
  };
}

export interface Earned {
  income: number;
  bounty: number;
  pay: number;
  sales: number;
}

export interface StoryRun {
  status: WorldStatus;
  steps: number;
  day: number;
  held: number;
  losses: number;
  /** Research projects finished, and soldiers hired, over the run. */
  researched: number;
  hired: number;
  /**
   * Credits by source. `income` is an estimate (the rate after each step times the days it took, before wages), and
   * `sales` leaves out what the workshop sold for lack of room.
   */
  earned: Earned;
  /** The ids of the story scenes seen, in order (every choice takes option 0). */
  scenes: string[];
  final: World;
}

/** Plays every scene now pending: the bot takes the first option of every choice. */
function playScenes(w: World, seen: string[]): World {
  let next = w;
  while (perkScene(next)) next = takePerk(next, 0);
  for (let s = nextScene(next); s; s = nextScene(next)) {
    next = s.choice ? choose(next, s, 0) : see(next, s.id);
    seen.push(s.id);
  }
  return next;
}

const costOf = (w: World, id: string): number => researchCost(nodeById(id)!, w.research.studied, researchOff(w));

const BOT_WEAPONS = ['rifle', 'shotgun', 'smg', 'sniper'] as const;

/**
 * The base policy before each fight: study a recovered weapon it can spare, research the cheapest project that leaves 60
 * credits spare, build a rifle when short of them and rich enough, sell weapons of a kind beyond four, hire while fewer
 * than four soldiers are ready, train the first soldier who can, then field the best four.
 */
function tendBase(w: World, counters: { hired: number; earned: Earned }): World {
  let next = w;
  for (const key of BOT_WEAPONS) {
    // spare: another of the kind stays, or four other weapons arm the squad
    if (STUDYABLE.includes(key) && canStudy(next, key)
      && (next.stash[key] > 1 || weaponCount(next.stash) - next.stash[key] >= 4)) next = study(next, key);
  }
  const options = researchOptions(next)
    .filter((id) => next.credits - costOf(next, id) >= 60)
    .sort((a, b) => costOf(next, a) - costOf(next, b));
  if (options.length > 0) next = startResearch(next, options[0]);
  if (next.stash.rifle < 4 && canBuild(next, 'rifle') && next.credits - buildPrice('rifle') >= 100) {
    next = startBuild(next, 'rifle');
  }
  for (const key of BOT_WEAPONS) {
    while (next.stash[key] > 4) {
      next = sell(next, key);
      counters.earned.sales += salePrice(key);
    }
  }
  while (next.soldiers.filter((s) => s.status === 'ready').length < 4 && canHire(next)) {
    next = hire(next);
    counters.hired += 1;
  }
  const trainee = next.soldiers.find((s) => canTrain(next, s.name));
  if (trainee) next = startTraining(next, trainee.name);
  return stockUp(setSquad(next, autoSquad(next)));
}

/** What the bot keeps in the armory before a fight, in the order it buys: a rifle each, a spare clip and a grenade each, two medkits, then more. */
const WANTS: readonly [StashKey, number][] = [['rifle', 4], ['clip', 4], ['grenade', 4], ['medkit', 2], ['clip', 8], ['grenade', 8]];

/** Buys the kit it wants in the market, keeping enough credits for the mercenaries' loan fees. */
function stockUp(w: World): World {
  let next = w;
  const reserve = BASE_RULES.mercFee * deployed(w).mercs;
  for (const [key, want] of WANTS) {
    while (next.stash[key] < want && canBuy(next, key) && next.credits - marketPrice(next, key) >= reserve) next = buy(next, key);
  }
  return next;
}

/**
 * Plays a whole story with a trivial strategic policy: attack the capital when it is open, else the lowest-numbered
 * region that can be attacked, else visit the lowest-numbered region that can be visited. Stops when the story ends,
 * when nothing can be done, or after `maxSteps` actions.
 */
export function runStory(seed: number, difficulty: DifficultyId, play: PlayMission, maxSteps = 300): StoryRun {
  const scenes: string[] = [];
  let w = playScenes(newWorld(seed, difficulty), scenes);
  let steps = 0;
  let losses = 0;
  const counters = { hired: 0, earned: { income: 0, bounty: 0, pay: 0, sales: 0 } };
  const { earned } = counters;
  while (w.status === 'active' && steps < maxSteps) {
    const day = w.day;
    const targets = attackable(w);
    const target = targets.includes(CAPITAL_REGION) ? CAPITAL_REGION : targets[0];
    if (target !== undefined) {
      w = playScenes(tendBase(w, counters), scenes);
      const spec = missionFor(w, target);
      const rules = storyRulesOf(w);
      const loadout = chooseLoadout(STORY_KIT_BUDGET, w.stash, rules);
      const finished = play(spec, w, loadout);
      if (finished.status === 'lost') losses += 1;
      if (finished.status === 'won') earned.pay += missionPay(spec.type) + (spec.bonus && bonusMet(spec.bonus, finished) ? bonusPay(spec.type) : 0);
      const squad = finished.units.filter((u) => u.side === 'player').slice(0, deployed(w).roster.length);
      earned.bounty += squad.reduce((sum, u) => sum + BASE_RULES.bounty * u.kills, 0);
      earned.sales += settleGear(w, loadout, finished).saleCredits;
      w = playScenes(resolve(w, spec, finished, loadout, loadoutCost(loadout, w.stash, rules)), scenes);
    } else {
      const place = REGIONS.find((r) => canVisit(w, r.id));
      if (!place) break;
      if (w.regions[place.id].holder === 'wild') earned.sales += visitFind(w, place.id).credits;
      w = playScenes(visit(w, place.id), scenes);
    }
    w = playScenes(leaveToGarrison(w), scenes); // the bot never defends
    earned.income += incomePerDay(w) * (w.day - day);
    steps += 1;
  }
  return {
    status: w.status, steps, day: w.day, held: regionsHeld(w), losses, researched: w.research.done.length, hired: counters.hired, earned, scenes, final: w,
  };
}
