# Mission comic

The five panels shown on the way to a mission (`src/screens/comic.ts`). The file name is the art id (`COMIC_ART_IDS`).

| File | Panel | Size |
|---|---|---|
| `comic_run.png` | 1, the squad running to the chopper | 152 x 168 |
| `comic_takeoff.png` | 2, takeoff | 152 x 168 |
| `comic_flight.png` | 3, the flight | 152 x 168 |
| `comic_arrival_south.png`, `_west`, `_centre`, `_east`, `_north` | 4, the target from above, one per planet map area | 232 x 168 |
| `comic_deploy.png` | 5, landing and deployment | 232 x 168 |

## PixelLab panels (2026-12-01)

Run, takeoff, flight and deploy are PixelLab pictures (trial daily bonus, 1 generation each), used as returned.

| File | Tool | Job id | Made from |
|---|---|---|---|
| `comic_flight.png` | `create_image_pixen` | `395fc25f-09eb-465d-999c-2e3e9ad27749` | text |
| `comic_takeoff.png` | `edit_image_pixen` | `ca0da4b2-da3c-463e-9cb3-12e7dae4d1bf` | flight |
| `comic_run.png` | `edit_image_pixen` | `a1275df1-32cd-4930-b82e-d9f72c6ea7f6` | a first run edit of takeoff (`13465960-497f-4f67-98f1-38f6758f3463`) |
| `comic_deploy.png` | `edit_image_pixen` | `01444d2e-8adc-449c-8a6a-8f1da7062836` | a first deploy edit of takeoff (`09029f0e-d5a1-4383-a2a3-e0ed70be8ccb`) |

Flight settings: 152 x 168, `view: side`, `direction: east`, `outline: lineless`, `detail: medium detail`. Prompt:

> side view of a dark olive green military transport helicopter flying to the right over a dusty frontier valley at
> dusk, open side door, gritty hand-painted pixel art, lineless, dark moody lighting, muted warm browns and rust with a
> dim violet sky. The helicopter is large in the upper middle, main rotor and tail rotor fully inside the picture. Far
> below, barren dust flats, low rocky mesas and a thin river. Science fiction. No text, no logos, no flags.

Edits kept the helicopter the same across panels: each instruction said what to change and to keep the sky, colours and
style. Known flaws, kept: the flight helicopter is cut off at the left edge; the run panel has a boxy block under the
helicopter and five soldiers.

## Gemini arrival views (2026-12-03)

The five arrival views were made in Gemini (one chat, 1200 x 896 JPEGs, downloaded by Rui). Each prompt began with
"Aerial view looking down at a steep angle from the open door of a helicopter flying over a frontier colony planet at
dusk. Gritty hand-painted pixel art, lineless (no black outlines), medium detail, crisp hard-edged pixels." and named
the same small fenced compound; only the ground changed:

| File | Ground |
|---|---|
| `comic_arrival_south.png` | rust-brown cratered plain |
| `comic_arrival_west.png` | olive marsh with a winding river, giving way to dry steppe |
| `comic_arrival_centre.png` | pale salt pans with cracked polygons and low dunes |
| `comic_arrival_east.png` | rust wasteland strewn with scrap |
| `comic_arrival_north.png` | burnt volcanic ridges and ravines, compound on a plateau |

Conversion: centre crop to 232:168 (the west view instead cut at 140, 40, 1200, 808 to drop the aircraft window
frame), scaled to 232 x 168 (Lanczos), 128-colour octree palette PNG, 10 to 16 KB each.

`node scripts/draw-comic-placeholders.mjs` still draws a missing arrival view from `art-src/planet/backdrop.png`.
Naming a picture draws it again and **replaces the file**, so do not name any of these.

## Replacing one

Save the new PNG over the file, at the size above, then run `node scripts/build-comic-art.mjs` (or `npm run art`). A
test fails when `src/art/comic.generated.ts` and the files differ, or a picture is 60 KB or more as it ships.

For PixelLab arrival views, take the wording for each area from the backdrop prompt in `art-src/planet/README.md`.
