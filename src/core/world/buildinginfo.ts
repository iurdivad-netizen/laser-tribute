import { rankFor } from '../ranks';
import { BASE_RULES, bedCount, levelsOf } from './base';
import { netIncomePerDay, wagesPerDay, type World } from './world';

export type InfoId = 'lab' | 'market' | 'barracks' | 'training' | 'hospital' | 'wait';

export interface BuildingInfo {
  title: string;
  lines: string[];
}

const pct = (n: number): number => Math.round(n * 100);

/** A plain explanation of a building, with the game's live numbers (nothing typed in, so a balance change shows up here). */
export function buildingInfo(id: InfoId, w: World): BuildingInfo {
  const levels = levelsOf(w.research.done);
  switch (id) {
    case 'lab':
      return {
        title: 'LAB',
        lines: [
          'Research unlocks new gear and base upgrades.',
          'One project runs at a time and its credits are spent when it starts.',
          `Labs level ${levels.labs}: projects take ${pct(BASE_RULES.labFactor[levels.labs])}% of their normal days.`,
          'Better labs are a research project too.',
        ],
      };
    case 'barracks':
      return {
        title: 'BARRACKS',
        lines: [
          `Your soldiers sleep here: ${w.soldiers.length} of ${bedCount(w.research.done)} beds are in use.`,
          `Hiring costs ${BASE_RULES.hireCost} credits and needs a free bed. Each soldier beyond ${BASE_RULES.freeSoldiers} is paid ${BASE_RULES.wage} credits a day.`,
          `A fight needs four. Each missing soldier is replaced by a loaned mercenary for ${BASE_RULES.mercFee} credits.`,
          'More beds come from the Barracks projects in the lab.',
        ],
      };
    case 'market': {
      const { durable, consumable, sale, build } = BASE_RULES.prices;
      const { alliedDiscount, maxDiscount } = BASE_RULES;
      const { space, spacePerLevel } = BASE_RULES.armory;
      return {
        title: 'ARMORY',
        lines: [
          `Researched weapons, armour and scopes cost ${durable[0]}x base price, supplies ${consumable[0]}x; unresearched ${durable[1]}x and ${consumable[1]}x. It buys at ${sale}x.`,
          'Gear you do not use stays here. A won fight brings it back; a lost one means what the squad took is lost.',
          `Each item takes 1 of ${space} spaces, +${spacePerLevel} per Armory level; extra is sold, cheapest first. Allies cut prices ${pct(alliedDiscount)}% each, up to ${pct(maxDiscount)}%.`,
          `The workshop builds any researched item, one at a time: weapons, armour and scopes for ${build.durable}x, supplies for ${build.consumable}x.`,
        ],
      };
    }
    case 'training': {
      const level = levels.training;
      return {
        title: 'TRAINING',
        lines: [
          level === 0 ? 'Not built yet: research Training facility I at the lab.' : 'Training makes a ready soldier better without a fight.',
          `It takes ${BASE_RULES.trainDays} days, one soldier per facility level at a time, and each is out of the squad meanwhile.`,
          level === 0
            ? 'Each training lifts the soldier to the next rank, up to a cap that grows with the facility.'
            : `Each training lifts the soldier to the next rank. Level ${level} trains up to ${BASE_RULES.trainCaps[level - 1]} points (${rankFor(BASE_RULES.trainCaps[level - 1]).name}).`,
        ],
      };
    }
    case 'hospital':
      return {
        title: 'FIELD HOSPITAL',
        lines: [
          'After a won fight, a soldier who fell may be saved instead of lost.',
          `Your second chance is ${pct(BASE_RULES.hospitalChance[levels.hospital])}% per fallen soldier (level ${levels.hospital} of 2).`,
          `Hurt soldiers heal ${BASE_RULES.healPerDay[levels.hospital]} HP a day ${levels.hospital === 0 ? 'resting at the base' : 'here'} and cannot fight until whole.`,
        ],
      };
    case 'wait':
      return {
        title: 'WAIT',
        lines: [
          `Waiting passes ${BASE_RULES.waitOptions.join(' or ')} days with nothing else done.`,
          `Income arrives every day: now ${netIncomePerDay(w)} credits a day${wagesPerDay(w) > 0 ? ' after wages' : ''}.`,
          'Research, training and healing move forward.',
          'On harder settings the enemy grows stronger or counterattacks.',
        ],
      };
  }
}
