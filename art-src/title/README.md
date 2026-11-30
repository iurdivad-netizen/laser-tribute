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

Known flaws, kept: the memorial gravestones carry made-up lettering, and the fortress came out castle-like.

A scene screen draws its painting `SCENE_LIFT` pixels higher, because its text box covers the lower part. Edge colours
for each painting are in `EDGES` in `src/screens/titleart.ts`.
