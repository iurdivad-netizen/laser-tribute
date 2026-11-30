# Mission comic

The five panels shown on the way to a mission (`src/screens/comic.ts`). The file name is the art id (`COMIC_ART_IDS`).

| File | Panel | Size |
|---|---|---|
| `comic_run.png` | 1, the squad running to the chopper | 152 x 168 |
| `comic_takeoff.png` | 2, takeoff | 152 x 168 |
| `comic_flight.png` | 3, the flight | 152 x 168 |
| `comic_arrival_south.png`, `_west`, `_centre`, `_east`, `_north` | 4, the target from above, one per planet map area | 232 x 168 |
| `comic_deploy.png` | 5, landing and deployment | 232 x 168 |

## Placeholders

All nine are placeholders drawn by script: `node scripts/draw-comic-placeholders.mjs`. It only writes pictures that are
missing. Name a picture to draw it again: `node scripts/draw-comic-placeholders.mjs comic_run`. The squad views come
from `art-src/pixellab/squad/`; the arrival views are cut from `art-src/planet/backdrop.png`.

## Replacing one

Save the new PNG over the file, at the size above, then run `node scripts/build-comic-art.mjs` (or `npm run art`). A
test fails when `src/art/comic.generated.ts` and the files differ, or a picture is 60 KB or more as it ships.

For PixelLab arrival views, take the wording for each area from the backdrop prompt in `art-src/planet/README.md`.
