# PixelLab sources

Since 2026-12-24 the game draws its soldiers itself: they are modelled in `src/art/soldier.ts` and rendered to pixels by
`src/art/model.ts`. The soldier folders below (and their walking legs) are the figures they replaced, kept for reference;
nothing reads them.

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

## Riftstalker and broodwarden (rebuilt 2026-12-24)

`riftstalker.png` and `broodwarden.png`: one finished sheet each, 9 x 6 cells of 80x48, feet on the last row, the body's
middle on the cell's middle, one shared palette per creature (64 and 56 colours, so no colour flickers between frames).
Rows: s, se, e, ne, n (the other three facings are mirrored), then the death. Columns: stand, four walk frames, four attack
frames; in the last row six falling frames and the body with its green pool. `node scripts/build-creatures.mjs` reads them.
The figures are drawn at the 40 px they were made at; until 2026-12-24 they were shrunk to 32 px, which blurred them. The
breathing is made in code (`src/art/creatures.ts`).

Where the frames come from (all still in the PixelLab gallery under these job ids):

- Riftstalker stand: `create_character` `8d222132-e1ab-48a8-bc96-6ccb8c2b442f` (v3, 40x40). Prompt: tall alien stalker in
  teal-grey chitin armour plates, pale bony bald elongated skull head, hunched shoulders, long arms with claws, dark cracked
  armour with brown flesh showing, arms at the sides, no weapon.
- Riftstalker walk, `animate_image`, 64x64: se `4a9dbd5b-5019-474f-9cae-b845e29c4587` (2, 3, 5, 7), e `f03dff25-7724-4a8d-9641-98e53019b4cb` (2, 4, 7,
  6), ne `9b374aac-8bc3-410a-863f-00ae7d0638f2` (2, 3, 5, 7). Front and back:
  `256f8141-9888-4c70-8b07-74b440823c7f`, both on 112x56 (1 generation), s frames 3, 2 and n frames 8, 4, each with its mirror.
- Riftstalker attack, frames 5 (arm out) and 3 (arm down); the violet blast at the hand is drawn in code, because the
  generated ones differed in colour and shape from view to view: s `4cf50fa5-545e-4ca2-8062-10e0d1795de3`, se
  `8889fca0-77cd-4af3-8502-3aa3b759faf4`, e `d5d4e95d-e4dd-40dd-b777-c3c5a6f0982e`, ne `e0992df2-f72d-4fca-9bfa-c85017009ef6`,
  n `810d6237-1ad4-4627-bd70-4e134104a630`.
- Broodwarden stand: `broodwarden-gemini.png`, one Gemini picture (Rui's account, 1344x756) of five views on flat green,
  cut out and shrunk to 40 px wide.
- Broodwarden walk: job `066c873c-a61d-4993-a425-212d8c3caa22`, all five views on one 144x112 canvas (2 generations).
- Broodwarden attack: job `2266c508-68f2-41c4-8fa4-1dec13b5d685`, five views on 192x112 (3 generations). Its yellow light
  trails were patchy; they were taken out and one arc drawn in code instead.
- The broodwarden's shell is brightened by about a fifth and the black inside its body made maroon, to stand out from dark floors.
- Both deaths: job `63cf91bd-5a77-439f-9446-22ad61a8190d`, both creatures on 112x56 (1 generation).

Putting all views on one canvas costs 2 or 3 generations instead of 5, and the views move in step.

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
