# Painted screens

Painted with PixelLab (`create_image_pixen`, 1 generation, free plan) on 2026-11-28 and used as downloaded, with no
processing. The game bakes the PNG into `src/art/title.generated.ts` with `npm run art`; the file name is the art id (see
`TITLE_ART_IDS` in `src/screens/titleart.ts`).

Settings: 640 x 400, `view: side`, `outline: lineless`, `detail: medium detail`, opaque.

| File | PixelLab job id |
|---|---|
| `title_backdrop.png` | `c43db186-b4b6-4f11-89d2-15a6fe4424cd` |

Prompt:

> wide side view landscape of a dusty frontier colony at dusk, gritty hand-painted pixel art, lineless, dark moody
> lighting, muted warm browns and rust with a dim violet sky. Large calm dark sky filling the upper two thirds. Far away
> on the horizon at the right, a sleek dark corporate military fortress of steel and concrete, a tall antenna tower,
> floodlights and small red warning lights, science fiction, not a castle. A low rocky mesa on the left, barren dust flats
> between. In the foreground along the bottom, dark dirt ground and a rough timber and wire camp fence. No people, no
> flags, no text, no logos.

The game draws the middle 480 pixels over the menu area and the rest to its sides. A wider window shows mirror images of
the picture beside it. A taller one shows the top and bottom edge colours, which the picture fades into over 24 pixels;
those colours are the `title_backdrop` entry of `EDGES` in `src/screens/titleart.ts`, so update them if the picture changes.

## Story scenes and end screens (2026-11-30)

Same tool and settings as the title, 1 generation each (trial daily bonus), one attempt each, used as downloaded.
`story_camp` plays behind every story scene except the memorials (`story_memorial`) and the two endings
(`story_victory`, `story_defeat`); the end screens of all modes use the victory or defeat painting.

| File | PixelLab job id |
|---|---|
| `story_camp.png` | `fd03b24a-f225-4e7b-964c-613bd3e01948` |
| `story_memorial.png` | `5267a4df-4041-43bd-951b-def4f5d2a815` |
| `story_victory.png` | `86283a4e-2292-404e-90a6-3e935b666aca` |
| `story_defeat.png` | `e404d702-9945-44f2-afd5-dcf3052001fe` |

Every prompt starts "wide side view of", names `gritty hand-painted pixel art, lineless` and the lighting, and ends
"No people, no text, no logos" (camp and memorial also "no flags", defeat "no bodies, no flags"). What each shows:

- camp: a small mercenary camp at night, patched tents, a campfire, supply crates, a radio mast
- memorial: a hilltop memorial at dusk, wooden grave markers, a rifle with a dented blue helmet, a lantern
- victory: the liberated colony at sunrise, a blue banner, the broken corporate fortress on the horizon
- defeat: the overrun camp at night, burning tents and smoke, blue helmets in the dirt, the fortress floodlights

The memorial gravestones carried made-up lettering and the victory and defeat fortresses came out castle-like; Gemini
fixed all three on 2026-12-05 (below), and the title backdrop's castle-like fortress the same day.

### Gemini fixes (2026-12-05)

Each painting was scaled up 2x (nearest neighbour), uploaded to Gemini and edited with one instruction that kept the
framing, colours, lighting and style and changed one thing:

- `story_memorial.png`: both gravestones plain stone, no lettering. Gemini also moved the scene a little.
- `story_defeat.png`: the castle replaced by flat-roofed concrete bunkers with an antenna tower; the two floodlights kept.
- `story_victory.png`: the castle replaced by a broken concrete base with a damaged antenna and thin smoke.
- `title_backdrop.png`: the castle replaced by a dark concrete base (flat bunkers, a domed command block with a lit
  gate, the antenna and floodlights kept). Its `EDGES` entry was updated too.

Claude captured each from Gemini's full-size image view in Chrome (1104 x 689, a screen capture, not a download),
cropped it to 16:10, scaled it to 640 x 400 (Lanczos) and saved a 256-colour octree palette PNG (34 to 65 KB). The
`EDGES` colours of the three are the mean of each picture's top and bottom rows, as before.

A scene screen draws its painting `SCENE_LIFT` pixels higher, because its text box covers the lower part. Edge colours
for each painting are in `EDGES` in `src/screens/titleart.ts`.

## Equipment screen (2026-12-03)

`equipment_backdrop.png` plays behind the equipment screen, under a 60% black shade (`EQUIPMENT_DIM` in
`src/screens/equipment.ts`) so the rows stay readable. Same tool and settings as the title, 1 generation, one attempt,
job `85f8ef57-a344-4157-a540-0ef7e38cbde5`. It has only 62 colours, so it was saved as a palette PNG (pixel for pixel the
same, 81 KB instead of 175 KB) to stay under the bake size limit. Prompt: the inside of a cramped mercenary armory tent at
night, mostly deep shadow, one dim warm lamp, weapon racks with rifles, ammunition crates, a workbench with tools, blue
helmets on a shelf, canvas walls; "No people, no text, no logos".

## Base building screens (2026-12-03)

Supplied by Rui on 2026-12-03, made with another AI image tool from the prompts in this session (not PixelLab). Each was
a 1312 x 816 JPEG; the black letterbox bars were cut off, the middle centre-cropped to 16:10, scaled to 640 x 400 (Lanczos)
and reduced to a 96-colour octree palette PNG (keeps the small blue helmets and red crosses; 50 to 72 KB each). They play
behind the base building screens under the same 60% shade as the equipment screen (`PANEL_BACKDROP` in
`src/screens/basepanels.ts`).

| File | Screen |
|---|---|
| `base_lab.png` | lab: research tent, chalkboard, microscope, salvaged machine, old monitor |
| `base_barracks.png` | barracks: bunk beds, blue helmets on hooks, footlockers, card table |
| `base_training.png` | training: outdoor yard at dusk, paper targets, sandbags, climbing wall, rifle rack |
| `base_hospital.png` | field hospital: operating table, drip stands, medicine cabinet, cots |

## Squad screen (2026-12-03)

`squad_barracks.png` plays behind the squad selection screen (`drawSquad` in `src/screens/squad.ts`) under the same 60%
shade. Made in Gemini (1 generation, downloaded by Rui). Prompt: wide side view of a dusty muster yard in front of a long low
timber bunkhouse at a frontier mercenary camp at dusk, red-brown corrugated roof, chimney with thin smoke, lamp-lit windows,
a rifle rack, four blue helmets on a bench, a chalkboard roster, sandbags and crates; gritty hand-painted pixel art,
lineless, crisp hard-edged pixels; no people, no text, no logos. The 1312 x 816 JPEG lost its 39 px black bar at the top,
was centre-cropped to 16:10, scaled to 640 x 400 (Lanczos) and reduced to a 96-colour octree palette PNG (76 KB).
