# PixelLab sources

The soldier and enemy figures in `src/art/figures.generated.ts` are converted from these PNGs by `node scripts/build-figures.mjs`.

- Generator: PixelLab (https://pixellab.ai), standard mode, 8 directions, size 32 (48x48 canvas), high top-down, black outline, flat shading, low detail, chibi proportions, no weapon. Terms: https://pixellab.ai/termsofservice
- `squad/`: character "Laser Tribute Standard 32", id `ee5cbe29-bf0c-4202-bfc9-3c82b21704cf`, generated 2026-10-07. Prompt: blue-uniform soldier with a big round blue helmet, arms at the sides, no weapon, chunky retro squad game sprite.
- `enemy/`: character "Laser Tribute Enemy 32", id `69bb7c81-d0e2-4243-8b26-3e4addeb32d3`, generated 2026-10-07. Prompt: enemy soldier in a dark red uniform with a black cap and a dark red vest, arms at the sides, no weapon, chunky retro squad game sprite.
- File names are the views the game uses: n, ne, e, se, s (PixelLab north, north-east, east, south-east, south). West-side facings are mirrors made in the game.

## Enemy roles (2026-11-30)

One figure per enemy role, same settings as above, 1 generation each (trial bonus), one attempt each. Every prompt starts as a dark red enemy soldier and ends with "arms at the sides, no weapon, chunky retro squad game sprite".

| Folder | Character id | What the prompt adds |
|---|---|---|
| `officer/` | `79a26218-7fe6-43a1-a9e7-52ccd96da1b8` | black peaked officer cap with a gold band, gold shoulder epaulettes |
| `rusher/` | `e57e9081-7608-4ecc-899b-ef620edac58f` | orange bandana and orange shoulder pads |
| `flanker/` | `a4b3f1c1-d82d-4321-83d7-47f3fdc56b9e` | purple hood and scarf |
| `sniper/` | `7601e5ab-854f-437c-9fb4-adc096a0954e` | dark olive hood and cyan goggles (the hood came out red) |

`rusher/se.png` is moved 1 px to the right after download: the converter needs all figures within one 16 px wide box.

## The four original soldiers (2026-12-03)

One figure each for Alvarez, Brandt, Chen and Dubois, same settings as above, 1 generation each (trial bonus). The game
picks them by soldier name (`figureSide` in `src/art/figure.ts`); hires keep `squad/`. Every prompt is a blue-uniform
soldier and ends with "arms at the sides, no weapon, chunky retro squad game sprite".

| Folder | Character id | What the prompt adds |
|---|---|---|
| `alvarez/` | `474dce2e-aa85-4c39-a38f-84aa0eaaafe7` | commander with a bright green beret on grey hair (it came out as a green cap) |
| `brandt/` | `21e1ee0b-7492-4ddb-ab93-f87008d2a8f9` | big broad veteran, bald shaved head, dark olive vest |
| `chen/` | `dd0cb2a4-f6c6-41e2-9682-073cba2ae416` | medic: blue helmet with goggles, white armband with a red cross, teal backpack |
| `dubois/` | `ba26ad98-a7de-4088-8af2-9d393eaead65` | young soldier, messy ginger hair, brown scarf (it kept a blue cap) |

A first Alvarez (`d47902ef-ca11-4574-89a0-115a35c0a271`, dark green beret) came out with a blue cap like the squad and
was dropped. Fixes after download, so every figure fits the 16 x 32 box: `chen/e.png` and `chen/se.png` moved 1 px right;
`dubois/ne.png` lost its 2 pixels in column 32 (cap tip); the views of Alvarez and Dubois taller than 32 rows lost the
body row most like the row below it (one row, two in `alvarez/e.png`).

## Stage 2 (2026-10-08)

- `tiles/wall.png`: PixelLab top-down tileset id `1b08e4ca-a47c-4521-8d0e-995b68c071ee` (standard mode, 16 px, high top-down, medium detail, flat shading, single colour outline, lower "dark worn metal floor panels with faint seams", upper "grey brick wall, seen from above"); the all-upper tile. Terms: https://pixellab.ai/termsofservice
- Tried and rejected: the same tileset's floor (olive, with rows of black slots that read as a grating), a second tileset `0a4a6dae-a63a-4049-b414-0a95ede242dd` (calmer blue-grey floor, but its wall came out pale blue), and a 16 px rifle from `create_object_pro_flash` (object `7879f9be-72ca-4945-bd6f-7da5abf60f3b`: it drew the rifle standing upright and unreadable; this tool costs about 4 generations per piece, and `create_map_object` cannot go below 32 px).
- Hand-drawn in `scripts/hand-images.mjs` (palette per piece, in the style of the soldiers): `floor_a` (dark neutral panels; the mirrored and turned variants are made by the converter), both doors, the three items and both corpses.

## Stage 3 (2026-11-03)

- `tiles/wall.png` is now `tiles/wall.pixellab-original.png`, kept for reference but no longer read: a PNG with the tile's name would override the hand-drawn entry, and the wall is now drawn by hand in `scripts/hand-images.mjs` (staggered stone blocks, three body tones, lit top and left edges, shaded bottoms). The floor plate was redrawn there too.

## Concrete props from Gemini (2026-12-04)

`props/oil_drum.png` (16x18, a tall prop) and `props/barrier.png` (16x16) override the hand-drawn `prop_oil_drum` and
`prop_barrier`. Gemini (Rui's account) redrew the six Concrete props as chunky 16 px grid pixel art on flat green from
the current sprites; the prompt asked for big visible pixels, at most 6 colours and a 1 px near-black outline. Each prop
was shrunk by sampling the most common colour in each grid cell, merged to 8 colours, and every edge pixel set to the
outline colour. The drum was resampled 10 cells wide to keep its old footprint. The other four came out worse than the
hand-drawn ones and were not used.

## Smoke cloud (2026-12-07)

`effects/smoke.png` (32x32, 5 colours), PixelLab `create_image_pixflux`, job `4512028a-ea0f-40d4-9ac9-559f2197ab65`, seed
23, lineless, basic shading, transparent background. Prompt: "billowing smoke cloud made of many round white and light
grey puffs, wispy broken edges, smoke grenade effect, not a rock". It replaces the code-made 16x16 smoke sprite and is
drawn centred on its tile, larger than it, so neighbouring smoke tiles run together. A first try (seed 11) looked like a
rock and was dropped. `node scripts/build-figures.mjs` bakes it into `src/art/smoke.generated.ts`, at 75% brightness so
it does not glow against the dark floors.

## Walking legs for the squad and enemy figures (2026-12-07)

`squad/walk/` and `enemy/walk/`: PixelLab `animate_character`, template `walking-4-frames`, 1 generation per view, on the
two characters above (animation groups `0be16256-2408-4f6d-9c93-f7e93201ee40` and `f8207415-c100-4d8b-9ab3-f57513dc2c17`).
Frames 2 and 4 (the two strides) are `<view>_0.png` and `<view>_1.png`, taken from the sheet the free pixel tool returns.
The game uses only their bottom 8 rows, in the standing figure's colours, so the body and weapon do not move
(`buildWalk` in `scripts/figures-lib.mjs`). Hires wear `squad`, plain enemies `enemy`; the four original soldiers and the
four enemy roles still have the code-made step until their walks are generated.

## One floor per theme (2026-12-09)

Every theme had the same riveted floor in another colour. Timber, steel, cave and stone now each have their own floor,
drawn by code in grey in `scripts/floor-art.mjs` (planks, diamond plate, cracked rock, flagstones). The theme gradient
map colours it, and the converter makes a mirrored `_b` and a turned `_c` of each. The concrete (base) theme keeps the
hand-drawn rivet plate. No image generator was used.

## More decals and concrete floors (2026-12-09)

Ten more floor decals (two per theme, `scripts/decal-art.mjs`) and two more concrete floors (`floor_plate`, `floor_worn`).
Decals now cover 14% of floor tiles (was 9%). The concrete theme lays its first floor on half its tiles and the two
new ones on the rest. Drawn by code; no image generator was used.

**Brandt recoloured (2026-12-12).** PixelLab drew him pale and bald; his portrait (`art-src/faces/face_man.png`)
is brown-skinned with cropped black hair. The `brandt/` PNGs, walk frames included, were recoloured by script (skin
ramp swapped, crown and back of the head painted as hair). Redo that after any new download of this character.

## Walking legs for Alvarez, Brandt and Chen (2026-12-10)

Same template and use as the squad and enemy walks, 1 generation per view (15). Animation groups: Alvarez
`5b5beb0a-012e-4190-8fc9-0759fd0fe66a`, Brandt `46cbd45c-7076-47a0-852e-a28ecb139487`, Chen
`2fee0de1-98c7-4e12-874d-bfbf001df400`. `<view>_0.png` and `<view>_1.png` are `frame_001` and `frame_003` of the
character ZIP. Chen `e` and `se` are moved 1 px right like the standing views. The four enemy roles still
have the code-made step.

## Walking legs for Dubois (2026-12-11)

Same template and use, 1 generation per view (5). Animation group `292b6e40-9dff-4de6-9f9b-adebb4000a41`.

## Walking legs for the officer and rusher (2026-12-13)

Same template and use, 1 generation per view (10). `animate_character` needs `mode: "template"`: left out, it uses
skeleton-v3 at 3 generations per view. Animation groups: officer `33b053f7-e6f7-47ce-9340-b712a12d0fa0`, rusher
`e7839628-9a54-4a39-879e-5d0a84efeeeb`. Rusher `walk/se` is moved 1 px right like the standing view.

## Walking legs for the flanker (2026-12-14)

Same template and use, `mode: "template"`, 1 generation per view (5). Animation group
`01c58027-aefd-45ae-8464-869f1efd0fae`. In the south view
`frame_001` and `frame_003` show one thin leg, so it uses `frame_000` and `frame_002`. The sniper still has the code-made step.

## Walking legs for the sniper (2026-12-16)

Same template and use, `mode: "template"`, 1 generation per view (5). Animation group
`3d165b46-30ed-48db-85f3-51568cacc91a`. North and south use `frame_000` and `frame_002` (001 and 003 show one leg);
south-east uses `frame_001` and `frame_002`; north-east and east use 001 and 003. Every side now has drawn walk legs.
The north-east frames came out with grey trousers (2026-12-18): the grey pixels above the two boot rows of `ne_0` and `ne_1` were repainted in the standing view's reds.
The pale glints on the boots and legs of `n_1`, `e_0` and `e_1` came out cyan in the game and were painted over with the neighbouring leg colour.

## Portal and egg (2026-12-16)

`spawners/portal.png` and `spawners/egg.png`, `create_image_pixen`, 32x32, transparent, single colour black outline,
jobs `a07e1788-c023-4a62-b830-76b25a100895` and `60fab432-6846-46cb-8230-d3cc8bab2bc2`. A first egg came out looking like a
plant and was dropped. `node scripts/build-creatures.mjs` reads them; they replace the shapes drawn by code.

## Riftstalker (2026-12-17)

`riftstalker/{n,ne,e,se,s}.png`: PixelLab `create_character`, mode v3, 40x40, high top-down, chibi proportions, 2
generations, id `8d222132-e1ab-48a8-bc96-6ccb8c2b442f`. Prompt: tall alien stalker in teal-grey chitin armour plates, pale
bony bald elongated skull head, hunched shoulders, long arms with claws, dark cracked armour with brown flesh showing, arms
at the sides, no weapon. It replaces the SpriteLab sheet, which had only front, side and back, so the diagonals reused one
thin side view. `scripts/build-creatures.mjs` shrinks each view to 32x32 (commonest colour per cell, edge pixels set back to
the outline colour) and makes the step and fire frames in code. The figure is now 32 px wide, was 20.

`riftstalker/e_step0.png`, `e_step1.png` (2026-12-20): the side walk, frames 3 and 8 of an `animate_image` job
`f03dff25-7724-4a8d-9641-98e53019b4cb` (1 generation) from `e.png` padded to 64x64 at (12,12), cropped back to 40x40. They
replace the code-made side steps; the west view mirrors them.

`riftstalker/{s,n}_step0.png`, `{s,n}_step1.png` (2026-12-21): the front and back walks, same method (1 generation each).
Front: frames 3 and 8 of job `3bf22fa6-549a-4466-8077-7cc3fe4260d9`. Back: frames 3 and 6 of job
`8b1080b3-b023-4d31-b62e-74a3e34498b6`.

`riftstalker/{se,ne}_step0.png`, `{se,ne}_step1.png` (2026-12-21): the diagonal walks, same method, each cropped 40x40 with the
feet on the bottom row (1 generation each). South-east: frames 2 and 5 of job `4a9dbd5b-5019-474f-9cae-b845e29c4587`.
North-east: frames 5 and 6 of job `9b374aac-8bc3-410a-863f-00ae7d0638f2`.

`riftstalker/{s,se,e,ne,n}_fire.png` (2026-12-22): the attacks, 60x40 (columns 2-61, feet on the bottom row), shrunk to 48x32
(1 generation each). s frame 6 of job `4cf50fa5-545e-4ca2-8062-10e0d1795de3`, se frame 7 of
`8889fca0-77cd-4af3-8502-3aa3b759faf4`, e frame 5 of `d5d4e95d-e4dd-40dd-b777-c3c5a6f0982e`, ne frame 6 of
`e0992df2-f72d-4fca-9bfa-c85017009ef6`, n frame 6 of `810d6237-1ad4-4627-bd70-4e134104a630`. No walk or attack is made in
code any more.

## Broodwarden (2026-12-17)

`broodwarden-gemini.png`: one Gemini picture (Rui's account, 1344x756) of five views on flat green, front, front-right, side,
back-right, back. Prompt, with the old front view (4x, 128x128) attached: redraw the pixel-art alien beast as a clean game
sprite sheet, same creature, crisp chunky pixel art on a 32 pixel grid, solid 1 pixel black outline, at most 12 colours, flat
bright green background, one row of five views. Tried first and not used: PixelLab `create_character` v3 from the old front
view (1 generation, noisy, no outline) and SpriteLab Rotate, Epic and Mythic (the same look as before, and a rounded blob).
`scripts/build-creatures.mjs` cuts the five views out by the green, shrinks them with one shared scale to 32x32 (commonest
colour per cell, colours rounded to steps of 20, dark edge pixels set to the outline colour) and makes the attack
frames in code. `scripts/creature-sheets.json`, the old SpriteLab sheet, is gone.

Side walk (2026-12-18): `broodwarden/e_0.png` and `e_1.png` are frames 1 and 6 of `animate_image` on the side stand frame (padded to
64x64, 8 frames, 1 generation, job `00c7bfaa-ab5f-46f8-9d36-d9456913acdc`), replacing the code-made side steps.
The diagonals the same way: `se_0`/`se_1` are frames 2 and 4 of job `38716dbd-ec15-4afb-b144-60da0cdf62aa`, `ne_0`/`ne_1` frames 7 and 3
of job `0cd5e6be-b176-4d1a-9e8e-90768de42c63`.
Front and back (2026-12-19): the animations reared the creature up, so only the legs are used: the middle columns (24-39) of rows
40-47 pasted over the stand frame, `_1` mirrored from the same source. `s_0`/`s_1` are from frame 5 of job
`5b4fa402-7396-445d-b091-67ab71dbb182`, `n_0`/`n_1` from frame 3 of job `b0001091-571c-47a2-8667-e8a5069cd6c0`.

Attacks (2026-12-20): `{view}_fire.png`, 48x32 (columns 8-55, rows 16-47 of the 64x64 frame) so the claws reach past the
tile; they replace the code-made attack poses. `animate_image` on each stand frame, 8 frames, 1 generation per view:
s frame 5 of job `bc51d2a7-27b4-49dd-af59-5791c7796df7`, se 3 of `ed14b713-9663-4d9a-9345-3355bcd65b18`, e 4 of
`1bbe1f57-1e2e-41f5-9a91-e2f0f3063836`, ne 8 of `c6e7408d-3af8-491b-ac4b-d8307e9234ce`, n 4 of
`48d53be7-d02b-47cd-90f5-5efdb2c67625`.

## Portal and egg, redrawn (2026-12-17)

`spawners/gemini-sheet.png`: one Gemini picture (Rui's account, 1408x704) of the portal and the egg side by side on white,
made from the two PixelLab sprites above (4x, attached). Prompt: redraw both as better, cleaner pixel art, keeping each idea
(violet and magenta rift with a black void, pale-blue energy at the rim, tendrils below; leathery orange-brown pod with a
split petal top and a glowing green core on a puddle of green slime), crisp chunky pixel art on a 32 pixel grid, a solid
1 pixel black outline, at most 16 colours each, flat white background. `scripts/build-creatures.mjs` cuts the two out at
the widest white gap, shrinks both with one scale to 32x32 (commonest colour per cell, colours rounded to steps of 24, lone
specks dropped, dark edge pixels set to black) and makes the idle loops as before. The old `spawners/portal.png` and
`egg.png` are gone; the eye of the portal is still at (15, 17), so the title screen is unchanged.

## Portal, PixelLab edit (2026-12-17)

`spawners/portal.png` is back: `edit_image_pixen` (1 generation, job `37cef3f1-74d8-4422-a1b9-61140df5bbe1`) on the Gemini portal
cut from `gemini-sheet.png`, instruction: cleaner, more readable pixel art, a clear glowing magenta ring around a black void,
calm dark violet swirl, a few pale-blue sparks, fewer noisy pixels, bold black outline. It replaces the Gemini portal; the
egg still comes from the Gemini sheet. A PixelLab edit of the egg (job `7fc36a2a-4a1d-48f2-9bb8-83b077cea9d9`) was cleaner but
looked like a pineapple and was not used. The eye of the portal moved up to (15, 15); `EYE` in `src/screens/titleart.ts` follows.

## Egg, PixelLab edit (2026-12-18)

`spawners/egg.png`: `edit_image_pixen` (1 generation, job `d47fa488-22d8-4ebc-b4d0-7c3e85a23832`) on the Gemini egg,
instruction: same alien egg, cleaner: leathery mottled brown-orange skin with a few dark wavy veins, fleshy petal lips
around the glowing green core, wet highlights, small slime puddle, black outline, no grid, not a fruit. A smoother first try
(job `c95dae04-f100-402c-baf1-ce87c9faef90`) looked plain and was not used. Both spawners are now their own 32 x 32 PNGs, so
`spawners/gemini-sheet.png` (described above) was removed.
