import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildManifest, renderManifestModule } from './art-lib.mjs';

/** The title art ids (kept equal to TITLE_ART_IDS in src/screens/titleart.ts by a test). */
export const TITLE_ART_NAMES = ['title_backdrop', 'story_camp', 'story_memorial', 'story_victory', 'story_defeat', 'equipment_backdrop',
  'base_lab', 'base_barracks', 'base_training', 'base_hospital', 'squad_barracks',
];

/** Reads `<id>.png` files from `dir` into data URIs, in `TITLE_ART_NAMES` order; a missing folder gives an empty manifest. */
export const buildTitleManifest = (dir, io) => buildManifest(dir, TITLE_ART_NAMES, 'title art', io);

export const renderTitleModule = (manifest) => renderManifestModule({
  script: 'build-title-art.mjs', dir: 'art-src/title', typeName: 'TitleArtId', typeFrom: '../screens/titleart', constName: 'TITLE_ART_DATA',
}, manifest);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const manifest = buildTitleManifest('art-src/title');
  writeFileSync('src/art/title.generated.ts', renderTitleModule(manifest));
  console.log(`wrote src/art/title.generated.ts: ${Object.keys(manifest).length} images`);
}
