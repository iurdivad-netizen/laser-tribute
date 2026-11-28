# Title screen in the story's painted style

## Why

The title screen is a code-drawn city at night with four identical small soldiers. Story mode is a hand-painted frontier
colony with named faces. The title should look like the same game.

## Goals

- A painted backdrop: dusk over the dust flats, a camp fence, the Meridian fortress with red lights on the horizon.
- The four mercenaries (Alvarez, Brandt, Chen, Dubois) shown with their painted faces and names.

## Non-goals

- No change to buttons, button positions, keys, saves, music or the first-click sound unlock.
- No clicking on faces. The faces do not react to a story save (for example a fallen mercenary).
- No change to the key hint text, the difficulty screen or any story screen.

## Anti-goals

- Text or buttons that are hard to read over the painting.
- Black bars or a hard picture edge on wide or tall windows.

## Constraints

- Menu space is 480 x 400. The window can be wider or taller; the scene must reach its edges.
- All text stays inside `TITLE.card` (existing test).
- Node tests have no DOM, so images may be missing: the screen must still draw.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| A | Painted backdrop only | Cleanest, no characters |
| B | Backdrop plus the four existing faces | Strongest link to the story, same cost. **Chosen by Rui** |
| C | One painting with the four mercenaries in it | More cinematic, but figures may not match the faces |

## Decided

- Approach B, art from PixelLab.
- Backdrop: draft 3, PixelLab job `c43db186-b4b6-4f11-89d2-15a6fe4424cd` (`create_image_pixen`, 640 x 400, side view,
  lineless, medium detail, 1 generation). **Approved by Rui.**

## Proposed layout (menu space)

- Backdrop drawn at x = -80, y = 0, 640 x 400.
- Logo, subtitle and buttons where they are today.
- The large dark panel behind the buttons goes. A thin dark strip stays behind the saved-game summary and the key hint.
- Four 64 px faces at y = 300, x = 94, 170, 246, 322, each in a thin frame, name below at y = 369.
- The code-drawn scene (`src/screens/titleart.ts`) and its test are removed.

## How it fits the code

Follow the camp art path: PNG in `art-src/title/` with a README, a build script added to `npm run art`, a generated
module in `src/art/`, loaded with `createArt` and passed to `drawTitle`. Faces come from `faceImage`.

## Left to the builder

- How the area outside the 640 x 400 picture is filled (flat or faded colours matched to the picture's edges).
- What shows before the image has loaded (a flat dark fill).
- Colour reduction of the PNG, if the baked size needs it.

Built as: mirror images to the sides; above and below, a stepped fade into the picture's edge colour. Stretched edge
pixels were tried first and showed as streaks on wide and tall windows. No colour reduction was needed.
