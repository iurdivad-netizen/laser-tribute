# Title art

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
those colours are `SKY` and `GROUND` in `src/screens/titleart.ts`, so update them if the picture changes.
