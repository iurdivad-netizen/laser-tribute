import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildManifest, renderManifestModule } from './art-lib.mjs';

/** The item card picture ids (kept equal to ITEM_ART_IDS in src/screens/itemart.ts by a test). */
export const ITEM_ART_NAMES = [
  'card_pistol', 'card_rifle', 'card_shotgun', 'card_smg', 'card_sniper',
  'card_frag', 'card_smoke', 'card_flash', 'card_incendiary',
  'card_medkit', 'card_armour', 'card_scanner', 'card_scope',
  'card_barracks', 'card_lab', 'card_contracts', 'card_hospital', 'card_training', 'card_armory',
  'card_barracks_1', 'card_barracks_2', 'card_barracks_3', 'card_lab_1', 'card_lab_2',
  'card_armory_1', 'card_armory_2', 'card_hospital_2', 'card_training_2', 'card_training_3',
];

/** Reads `<id>.png` files from `dir` into data URIs, in `ITEM_ART_NAMES` order; a missing folder gives an empty manifest. */
export const buildItemManifest = (dir, io) => buildManifest(dir, ITEM_ART_NAMES, 'item art', io);

export const renderItemModule = (manifest) => renderManifestModule({
  script: 'build-item-art.mjs', dir: 'art-src/item', typeName: 'ItemArtId', typeFrom: '../screens/itemart', constName: 'ITEM_ART_DATA',
}, manifest);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const manifest = buildItemManifest('art-src/item');
  writeFileSync('src/art/item.generated.ts', renderItemModule(manifest));
  console.log(`wrote src/art/item.generated.ts: ${Object.keys(manifest).length} images`);
}
