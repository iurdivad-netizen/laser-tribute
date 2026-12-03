import type { InfoId } from '../core/world/buildinginfo';
import type { ItemRef } from '../core/world/iteminfo';

/** The painted picture on each item's info card, then one per base building a research upgrade improves. */
export type ItemArtId =
  | 'card_pistol' | 'card_rifle' | 'card_shotgun' | 'card_smg' | 'card_sniper'
  | 'card_frag' | 'card_smoke' | 'card_flash' | 'card_incendiary'
  | 'card_medkit' | 'card_armour' | 'card_scanner' | 'card_scope'
  | 'card_barracks' | 'card_lab' | 'card_contracts' | 'card_hospital' | 'card_training' | 'card_armory';
export const ITEM_ART_IDS: readonly ItemArtId[] = [
  'card_pistol', 'card_rifle', 'card_shotgun', 'card_smg', 'card_sniper',
  'card_frag', 'card_smoke', 'card_flash', 'card_incendiary',
  'card_medkit', 'card_armour', 'card_scanner', 'card_scope',
  'card_barracks', 'card_lab', 'card_contracts', 'card_hospital', 'card_training', 'card_armory',
];

/** A research upgrade's node id without its level (`beds2` is `beds`), to the building it improves. */
const UPGRADE_ART: Record<string, ItemArtId> = {
  beds: 'card_barracks', labs: 'card_lab', contracts: 'card_contracts',
  hospital: 'card_hospital', training: 'card_training', armory: 'card_armory',
};

/** The picture for an item's card, or for a research upgrade the building it improves. */
export function itemArtId(ref: ItemRef): ItemArtId | null {
  if (ref.kind === 'node') return UPGRADE_ART[ref.id.replace(/\d+$/, '')] ?? null;
  return `card_${ref.kind === 'scope' ? 'scope' : ref.id}` as ItemArtId;
}

/** A building's INFO box shows the same picture as the research upgrades that improve it. Waiting has no building. */
const BUILDING_ART: Record<InfoId, ItemArtId | null> = {
  lab: 'card_lab', market: 'card_armory', barracks: 'card_barracks', training: 'card_training', hospital: 'card_hospital', wait: null,
};
export const buildingArtId = (id: InfoId): ItemArtId | null => BUILDING_ART[id];
