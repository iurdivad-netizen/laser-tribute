import type { InfoId } from '../core/world/buildinginfo';
import type { ItemRef } from '../core/world/iteminfo';
import type { BaseLevels } from '../core/world/base';

/** The painted picture on each item's info card, then one per base building a research upgrade improves, then its upgraded looks. */
export type ItemArtId =
  | 'card_pistol' | 'card_rifle' | 'card_shotgun' | 'card_smg' | 'card_sniper'
  | 'card_frag' | 'card_smoke' | 'card_flash' | 'card_incendiary'
  | 'card_medkit' | 'card_armour' | 'card_scanner' | 'card_scope'
  | 'card_barracks' | 'card_lab' | 'card_contracts' | 'card_hospital' | 'card_training' | 'card_armory'
  | 'card_barracks_1' | 'card_barracks_2' | 'card_barracks_3' | 'card_lab_1' | 'card_lab_2'
  | 'card_armory_1' | 'card_armory_2' | 'card_hospital_2' | 'card_training_2' | 'card_training_3';
export const ITEM_ART_IDS: readonly ItemArtId[] = [
  'card_pistol', 'card_rifle', 'card_shotgun', 'card_smg', 'card_sniper',
  'card_frag', 'card_smoke', 'card_flash', 'card_incendiary',
  'card_medkit', 'card_armour', 'card_scanner', 'card_scope',
  'card_barracks', 'card_lab', 'card_contracts', 'card_hospital', 'card_training', 'card_armory',
  'card_barracks_1', 'card_barracks_2', 'card_barracks_3', 'card_lab_1', 'card_lab_2',
  'card_armory_1', 'card_armory_2', 'card_hospital_2', 'card_training_2', 'card_training_3',
];

type Upgrade = keyof BaseLevels;
/** Each upgraded building's picture by research level (index 0 = not upgraded); a level past the list keeps its last picture. */
const LEVEL_ART: Record<Upgrade, readonly ItemArtId[]> = {
  beds: ['card_barracks', 'card_barracks_1', 'card_barracks_2', 'card_barracks_3'],
  labs: ['card_lab', 'card_lab_1', 'card_lab_2'],
  armory: ['card_armory', 'card_armory_1', 'card_armory_2'],
  hospital: ['card_hospital', 'card_hospital', 'card_hospital_2'],
  training: ['card_training', 'card_training', 'card_training_2', 'card_training_3'],
  contracts: ['card_contracts'],
};
const atLevel = (upgrade: Upgrade, level: number): ItemArtId => {
  const list = LEVEL_ART[upgrade];
  return list[Math.min(level, list.length - 1)];
};

/** The picture for an item's card, or for a research upgrade the building as it will be after it (`beds2` is Barracks II). */
export function itemArtId(ref: ItemRef): ItemArtId | null {
  if (ref.kind === 'node') {
    const m = /^([a-z]+)(\d+)$/.exec(ref.id);
    return m && m[1] in LEVEL_ART ? atLevel(m[1] as Upgrade, Number(m[2])) : null;
  }
  return `card_${ref.kind === 'scope' ? 'scope' : ref.id}` as ItemArtId;
}

/** A building's INFO box shows the building at its current research level. Waiting has no building. */
const BUILDING_UPGRADE: Record<InfoId, Upgrade | null> = {
  lab: 'labs', market: 'armory', barracks: 'beds', training: 'training', hospital: 'hospital', wait: null,
};
export function buildingArtId(id: InfoId, levels: BaseLevels): ItemArtId | null {
  const upgrade = BUILDING_UPGRADE[id];
  return upgrade ? atLevel(upgrade, levels[upgrade]) : null;
}
