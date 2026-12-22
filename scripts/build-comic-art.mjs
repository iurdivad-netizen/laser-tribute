import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildManifest, renderManifestModule } from './art-lib.mjs';

/** The comic art ids (kept equal to COMIC_ART_IDS in src/screens/comic.ts by a test). */
export const COMIC_ART_NAMES = [
  'comic_run', 'comic_takeoff', 'comic_flight',
  'comic_arrival_south', 'comic_arrival_west', 'comic_arrival_centre', 'comic_arrival_east', 'comic_arrival_north',
  'comic_deploy_south', 'comic_deploy_west', 'comic_deploy_centre', 'comic_deploy_east', 'comic_deploy_north',
  'comic_victory_1', 'comic_victory_2', 'comic_victory_3', 'comic_defeat_1', 'comic_defeat_2', 'comic_defeat_3',
];

/** Reads `<id>.png` files from `dir` into data URIs, in `COMIC_ART_NAMES` order; a missing folder gives an empty manifest. */
export const buildComicManifest = (dir, io) => buildManifest(dir, COMIC_ART_NAMES, 'comic art', io);

export const renderComicModule = (manifest) => renderManifestModule({
  script: 'build-comic-art.mjs', dir: 'art-src/comic', typeName: 'ComicArtId', typeFrom: '../screens/comic', constName: 'COMIC_ART_DATA',
}, manifest);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const manifest = buildComicManifest('art-src/comic');
  writeFileSync('src/art/comic.generated.ts', renderComicModule(manifest));
  console.log(`wrote src/art/comic.generated.ts: ${Object.keys(manifest).length} images`);
}
