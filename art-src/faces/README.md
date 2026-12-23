# Soldier faces

The game draws every soldier's face in story scenes, the training facility, the hospital and on the stats cards, and,
shrunk to 16 x 16, in lists. There are two kinds:

- **Hire faces:** 48 whole painted faces in `hires/`, used as they are.
- **Original faces:** the four originals are mixed from portrait parts.

```
node scripts/build-faces.mjs
node scripts/mix-faces.mjs sheet.png
```

The first bakes the six cleaned portraits and the 48 hire faces into `src/art/faces.generated.ts`; run it after changing
any of them (`npm run art` runs it too). The second writes every allowed mix (321, the six portraits included) to one
contact sheet. Both need Node 22.18 or later.

## Who gets which face

`src/art/facepick.ts` chooses by name, so a soldier keeps one face with nothing added to the save.

| Soldier | Head | Eyes | Mouth | Clothes |
|---|---|---|---|---|
| Alvarez | veteran | veteran | veteran | woman |
| Brandt | man | man | veteran | man |
| Chen | chen | chen | chen | chen |
| Dubois | dubois | dubois | dubois | dubois |

Everyone else wears one of the 48 hire faces. A name in `RECRUIT_SURNAMES` (`src/core/world/names.ts`) takes the face at
its place in the list, counted round the 48, so every face is in use. Any other name is hashed. Hires can share a face.
Reordering the surnames, or changing the number of faces, changes who wears what, also in existing saves.

## Hire faces

Generated outside the game from three sheets (kept as `hires/sheet_1.jpg` to `sheet_3.jpg`, as downloaded) and split on
2026-11-28 into `hire_01.png` to `hire_48.png`, 64 x 64:

| Files | Sheet | Grid | Pixels per art pixel |
|---|---|---|---|
| 01 to 16 | `sheet_1.jpg` (1408 x 768) | 6 x 4, one cell empty; near-twins and two undead-looking faces left out | 3 |
| 17 to 32 | `sheet_2.jpg` (1024 x 1024) | 4 x 4, row by row | 4 |
| 33 to 48 | `sheet_3.jpg` (1024 x 1024) | 4 x 4, row by row | 4 |

To split a sheet, each face was centred on its own width, set on its lowest pixel, and each block of art pixels averaged.
Pixels near the background became exactly `#141213`.

`build-faces.mjs` then repairs and shrinks them, leaving the PNG files untouched:

- 01 to 16: row 60 is repeated down to row 63, over a dark strip their sheet left there.
- 30: came out orange; its skin takes the tone of 21.
- All: cut to 62 colours (median cut), the number the baked format holds.

Known weak points: 02, 07, 09, 10, 14 and 47 are dark on the dark background and hard to read at 16 x 16; 09 and 10, and
28 and 46, look much alike; 06 has a round collar; the collar of 01 to 16 is greyer than the others'.

## Prompt for 16 more

Attach `sheet_3.jpg` as a style reference. The prompt that made it (the third sheet) asked for a square 1024 x 1024 sheet
of exactly 4 x 4 cells, true pixel art at 64 x 64 per cell (4 x 4 blocks), at most 48 colours per portrait, and:

> Match the attached reference sheet for style, framing, head size and uniform: gritty hand-painted, lineless, dark moody
> lighting, muted colours, realistic proportions. Do not repeat any person from the reference.
>
> Every portrait: head, neck and shoulders, the same dark grey-green high collar. No hats, helmets, headsets, glasses or
> masks. Strict front view, symmetrical face looking straight at the camera, nose centred, both ears visible. Same head
> size, same position and same eye height in every cell. Hair never hangs over the shoulders. Natural muted skin tones,
> never orange. Healthy living skin, no sunken or blackened eyes.
>
> 16 clearly different people, no near-twins, one per cell, left to right, top to bottom: (list all 16, each with sex,
> hair, face shape and one mark)
>
> Background: one flat very dark colour (#141213) in every cell. No checkerboard, no grid lines, no borders, no text, no
> numbers, no logos.

The generator did not keep to the colour limit. Adding faces also means raising `HIRE_COUNT` in
`scripts/build-faces.mjs`.

## Mixing portraits

Five straight-front portraits painted with PixelLab (`create_image_pixen`, 1 generation each, trial plan) on 2026-11-27
(`chen` on 2026-11-28), 64 x 64, saved as downloaded. They are mixed with the archived `dubois` portrait
(`art-src/archive/pixellab-faces/`, which also keeps the first `chen`). The mixing code and the swap rules are in
`src/art/facemix.ts`. The game now uses mixes for the originals only; no original uses the `blonde` portrait.

Settings: `direction: south`, no `view`, opaque, lineless, medium detail. Every prompt starts with "gritty hand-painted pixel
portrait, head and shoulders, dark moody lighting, scarred, worn, realistic proportions" and ends with "plain very dark
background". All but `woman` also say "passport photo pose, strict front view, face not turned, both ears equally visible,
shoulders level and square to the camera, symmetrical face looking straight at the camera, nose centred"; `woman` says
"strict front view, symmetrical face looking straight at the camera, nose centred".

| File | Character part of the prompt | PixelLab job id |
|---|---|---|
| `face_chen.png` | East Asian woman soldier, straight black hair tied back into a ponytail, bare forehead, small scar through one eyebrow, calm hard stare, dark slate blue collar | `a6958174-7a54-4b77-ba10-ae5dd3884753` |
| `face_woman.png` | Weathered woman soldier, cropped black hair, thin scar over one eyebrow, dark olive collar | `a34f4966-3847-480d-8bf2-74fa8e316ebb` |
| `face_veteran.png` | Veteran man soldier, short grey crew cut, clean-shaven, broad jaw, scar across one cheek, dark grey collar | `0ff69c2c-e34f-47eb-b80d-5e39e37b97c6` |
| `face_man.png` | Young man soldier, dark brown skin, short black hair, narrow face, small scar through one eyebrow, dark brown collar | `748665d3-df9c-4a0e-a8c9-37cb6bb4d537` |
| `face_blonde.png` | Young woman soldier, blonde hair tied back tight, round face, small scar on the chin, dark blue collar | `0d3c4fa5-dc8f-4e78-a2ac-901e6b55afbf` |

`chen` replaced a portrait that looked too much like `dubois`. Its prompt leaves out the passport and shoulder wording, and
its shaded background is painted out; `pockets` in `build-faces.mjs` marks the gaps its loose hair closes off.

One other attempt (the veteran without the pose wording, job `9f2368cf-c556-4fd3-9eca-a0df08fc030f`) came out turned and was
not kept.

### Swaps that are never drawn

Judged by eye on 2026-11-27, before `chen` was repainted (its parts are still not lent, and its collar rule is kept); the
lists follow `src/art/facemix.ts`. A face may always keep its own parts.

| Part | Rule | Why |
|---|---|---|
| Eyes | only `dubois`, `man` and `blonde` lend theirs | `chen`: not judged since the repaint; `woman`: look like black eyes; `veteran`: bring a red nose mark |
| Mouth | only `woman`, `veteran` and `man` lend theirs | `chen`: not judged since the repaint; `dubois`: grin drips black; `blonde`: blood-like mark |
| Mouth | `chen`, `woman` and `blonde` heads never take the `veteran` mouth | stubble |
| Clothes | `chen` and `man` heads never wear the `woman` or `veteran` collar | black block under the chin |
| Clothes | the `blonde` head never wears the `woman` collar | black block under the chin |

### Adding a mixing portrait

It must face straight front. Add its file to `SOURCES` in `scripts/build-faces.mjs` with the background colour, the eye
and mouth rows and the jaw points (measured by hand on an enlarged copy), add its name to `FaceName` and `FACES` in
`src/art/facemix.ts`, rebuild, then look at its swaps and extend the rules.


## Brighter faces 02, 07, 09, 10, 14 and 47 (2026-12-06)

These six were dark on the dark background and hard to read small, and 09 and 10 looked alike. They were put on one
3 x 2 sheet (each face 4x, nearest neighbour) and edited by Gemini: same people, framing, collar and style, with the dark
skin and hair lifted to warmer mid-tones, a soft rim light and open eyes; the person in 10 was given a shaved head and
light stubble to tell them from 09. The result was captured from Gemini's full-size view (not a download), each cell cut
out and Lanczos-scaled to 64 x 64, and the background connected to the edges set to exactly `#141213` (the bake test
needs the top corners exact). The heads sit a little smaller and lower than the other faces, and the collar of 02 and 14
is faint. Still weak: 28 and 46 look much alike, 06 has a round collar.

## Face 46 changed (2026-12-07)

28 and 46 looked much alike, so 46 was edited with PixelLab (`edit_image_pixen`, 1 generation, seed 7, job
`fac9aca5-a5ff-410d-8c18-6e1441c525b7`) from the old file: a chin-length black bob with a straight fringe, a scar on one
cheek and a rounder face, same collar and framing. Edge-connected background set to exactly `#141213`. This replaces the
"28 and 46 look much alike" notes above.

## Face 06 collar (2026-12-14)

06 had a round collar. The high collar of 08 was copied onto it from row 46 down (cloth and outline, not skin), by code.
No image generator was used.

## The enemy commander

`face_krail.png` is Commander Krail, painted with PixelLab (`create_image_pixen`, 1 generation, 2026-12-23, job
`d450d117-327c-45b4-9902-ff0586f06650`), 64 x 64. The cap badge came out like a skull and was repainted by hand as a plain
diamond. The game never shows the picture as it is: `src/art/broadcast.ts` turns it into a scrambled broadcast.
