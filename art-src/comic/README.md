# Mission comic

The five panels shown on the way to a mission (`src/screens/comic.ts`). The file name is the art id (`COMIC_ART_IDS`).

| File | Panel | Size |
|---|---|---|
| `comic_run.png` | 1, the squad running to the chopper | 152 x 168 |
| `comic_takeoff.png` | 2, takeoff | 152 x 168 |
| `comic_flight.png` | 3, the flight | 152 x 168 |
| `comic_arrival_south.png`, `_west`, `_centre`, `_east`, `_north` | 4, the target from above, one per planet map area | 232 x 168 |
| `comic_deploy_south.png`, `_west`, `_centre`, `_east`, `_north` | 5, landing and deployment, one per planet map area | 232 x 168 |

## PixelLab panels (2026-12-01)

Run, takeoff, flight and the first deploy panel are PixelLab pictures (trial daily bonus, 1 generation each), used as returned.

| File | Tool | Job id | Made from |
|---|---|---|---|
| `comic_flight.png` | `create_image_pixen` | `395fc25f-09eb-465d-999c-2e3e9ad27749` | text |
| `comic_takeoff.png` | `edit_image_pixen` | `ca0da4b2-da3c-463e-9cb3-12e7dae4d1bf` | flight |
| `comic_run.png` | `edit_image_pixen` | `a1275df1-32cd-4930-b82e-d9f72c6ea7f6` | a first run edit of takeoff (`13465960-497f-4f67-98f1-38f6758f3463`) |
| `comic_deploy.png` (since replaced) | `edit_image_pixen` | `01444d2e-8adc-449c-8a6a-8f1da7062836` | a first deploy edit of takeoff (`09029f0e-d5a1-4383-a2a3-e0ed70be8ccb`) |

Flight settings: 152 x 168, `view: side`, `direction: east`, `outline: lineless`, `detail: medium detail`. Prompt:

> side view of a dark olive green military transport helicopter flying to the right over a dusty frontier valley at
> dusk, open side door, gritty hand-painted pixel art, lineless, dark moody lighting, muted warm browns and rust with a
> dim violet sky. The helicopter is large in the upper middle, main rotor and tail rotor fully inside the picture. Far
> below, barren dust flats, low rocky mesas and a thin river. Science fiction. No text, no logos, no flags.

Edits kept the helicopter the same across panels: each instruction said what to change and to keep the sky, colours and
style. The flight and run panels had flaws (the helicopter cut off at the left edge; a boxy block under the helicopter);
both were later fixed with Gemini, below.

## Gemini fixes of flight and run (2026-12-05)

Each PixelLab panel was scaled up 6x (nearest neighbour), uploaded to Gemini and edited with one instruction that kept the
framing, sky, colours and style and changed one thing:

- `comic_flight.png`: the whole helicopter moved right and made a little smaller so it fits, rear rotor included.
- `comic_run.png`: the boxy block replaced by the lowered rear cargo ramp, the soldiers running up to it.

Claude captured each result from Gemini's full-size image view in Chrome (a screen capture, 514 x 689 and 624 x 689, not
a download), cropped it to 152:168 (flight keeps the top, run is centred), scaled it to 152 x 168 (Lanczos) and saved a
128-colour octree palette PNG (about 10 KB). The run helicopter now differs a little from the takeoff and flight ones.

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

These looked soft and painterly next to the other panels, so they were redrawn on 2026-12-05 (below).

## Gemini restyle of arrival and deploy (2026-12-05)

Panel 4 now matches the other panels: crisp chunky pixels, a violet-to-orange dusk sky band along the top and dark
red rocks in the lower corners. Panel 5 became one picture per area, so the landing shows the ground the arrival view
showed (`panelArt` in `src/screens/comic.ts` picks `comic_deploy_<area>`).

Arrival views: each old view, scaled up 4x (nearest neighbour), was uploaded to Gemini with a style picture and the
instruction to redraw the first picture in the art style, framing and lighting of the second, keeping its compound and
ground. The first try for south used `comic_takeoff` for the style and came out too dark; a follow-up asked for
chunkier pixels, brighter warm dusk light and the sky band. That south result was then the style picture for the
other four, so the set stays alike. North needed a second try after Gemini's daily limit.

Deploy views: the PixelLab deploy panel (4x) and the new south arrival made the new south landing. That landing was
then the first picture for the other four, each with its own area's arrival view as the second picture and the
instruction to keep the style, framing, helicopter, soldiers, red glow and rocks and change only the ground and the
distance to match (the compound far behind on the horizon).

Claude captured each result from Gemini's full-size image view in Chrome (a screen capture, about 924 x 689 for
arrivals and 850 x 634 for landings, not a download), cropped it to 232:168 (keeping the top, or centred where the
capture was wider), scaled it to 232 x 168 (Lanczos) and saved a 128-colour octree palette PNG (12 to 18 KB).

`node scripts/draw-comic-placeholders.mjs` still draws a missing arrival view from `art-src/planet/backdrop.png`.
Naming a picture draws it again and **replaces the file**, so do not name any of these.

## Ending panels (2026-12-22)

`comic_victory_1..3.png` and `comic_defeat_1..3.png` (152 x 168): the panels of the two ending scenes, one per line. Gemini
(one chat, with `comic_deploy_south` at 4x as the style picture), downloaded by Rui. Victory: the gate assault, the flag on
the tower, the helmet memorial. Defeat: the empty camp, the retreat, the cracked helmet. Gemini refused a burning camp, so
that prompt asks for an abandoned outpost with embers. Centre crop to 152:168 (the gate from row 58), Lanczos, 128-colour
palette PNG.

## Replacing one

Save the new PNG over the file, at the size above, then run `node scripts/build-comic-art.mjs` (or `npm run art`). A
test fails when `src/art/comic.generated.ts` and the files differ, or a picture is 60 KB or more as it ships.

For PixelLab arrival views, take the wording for each area from the backdrop prompt in `art-src/planet/README.md`.

## West and east landing distance fix (2026-12-05)

The first west and east landing panels kept the south crater plain in the far distance. Each was fixed with a Gemini
edit of the current picture: keep the foreground, sky, style and colours, and continue the area's own ground to the
horizon with no craters (west: the marsh and river fading into dry steppe; east: the rust wasteland and scrap). The
results were captured from Gemini's full-size view and converted as above (top 232:168 crop, Lanczos to 232 x 168,
128-colour octree palette).

## North arrival canyons (2026-12-06)

The north arrival view's canyons read as soft blobs. A Gemini edit of the current picture (uploaded 4x) kept the
framing, compound, lamps, sky and colours and redrew only the canyons as deep canyons with stepped rock walls, shaded
sides and hazy layered ridges. Captured and converted as above (top 232:168 crop, Lanczos to 232 x 168, 128-colour
octree palette).

## North landing helicopter (2026-12-06)

The helicopter in the north landing panel was see-through: the canyon wall and ground showed through its hull and
rear pod. A Gemini edit of the current picture (uploaded 4x, a fresh chat, since a follow-up in the first chat kept
failing) kept the soldiers, red glow, compound, canyon and sky and repainted only the helicopter as a solid,
lighter warm grey-brown hull with orange rim light. The first try (darker hull) was still see-through, so it was not
used. Captured and converted as above.

## North landing helicopter colour (2026-12-07)

The solid helicopter from the last fix was pale cream-brown, unlike the dark ones in the other four landing panels. A Gemini
edit (the north panel and the south panel uploaded 4x, a fresh chat) repainted only the helicopter in the south panel's
dark olive. Captured and converted as above.

## One helicopter in every panel (2026-12-07)

The comic had three helicopter looks. Rui picked the camouflage one of the take-off, flight and run panels. The flight
panel's helicopter was cut out by a hand-traced outline, scaled to 85% (nearest neighbour) and pasted onto all five
landing panels at the same place, after the old helicopters were filled over from the pixels around them. No image
generator was used. A Gemini edit of a landing panel must not repaint the helicopter.
