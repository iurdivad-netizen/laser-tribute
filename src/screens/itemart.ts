import type { ItemRef } from '../core/world/iteminfo';

/** The painted picture on each item's info card; research upgrades have none. */
export type ItemArtId =
  | 'card_pistol' | 'card_rifle' | 'card_shotgun' | 'card_smg' | 'card_sniper'
  | 'card_frag' | 'card_smoke' | 'card_flash' | 'card_incendiary'
  | 'card_medkit' | 'card_armour' | 'card_scanner' | 'card_scope';
export const ITEM_ART_IDS: readonly ItemArtId[] = [
  'card_pistol', 'card_rifle', 'card_shotgun', 'card_smg', 'card_sniper',
  'card_frag', 'card_smoke', 'card_flash', 'card_incendiary',
  'card_medkit', 'card_armour', 'card_scanner', 'card_scope',
];

/** The picture for an item's card, or null for a research upgrade. */
export function itemArtId(ref: ItemRef): ItemArtId | null {
  if (ref.kind === 'node') return null;
  return `card_${ref.kind === 'scope' ? 'scope' : ref.id}` as ItemArtId;
}
