# Soldier walk and shoot animation (design)

Date: 2026-12-04. Approved by Rui.

## Intent

Soldiers of both sides only glide between tiles (with a 1 px bob) and only get pushed back by a shot. Rui wants them
to visibly walk tile to tile and to show a firing pose, in the existing PixelLab figure style.

## Approaches

- **Code-made frames (picked).** Walk and fire frames are made at runtime from the existing figure pixels. Works for
  every figure set today, costs no image generations, and stays in style because it is the same pixels. A plain
  two-step shuffle, not a drawn walk cycle.
- PixelLab `animate_character` frames: the nicest walk, but 6 characters on a free plan of 5 generations a day, and
  48 px frames that must be squeezed into 16x32 like the figures. Could later replace the squad's walk frames.
- Gemini-drawn frames: about 15 images a day, downloaded by hand, and cannot match 16x32 sprites pixel for pixel.

## Design

- `src/art/figure.ts` makes posed figures, cached like `armedFigure`. Feet are on row 31 in every figure, so the bottom
  6 rows are the legs.
- Walk, 2 frames per view. Front and back views (n, s): one leg (left of column 8, or right of it) is lifted 1 px.
  Side and diagonal views (e, ne, se): the bottom 4 rows shift 1 px forward on one step and 1 px back on the next.
  Mirrored facings get them by the flip.
- Each `move` effect carries a stride (0 or 1) that alternates along a walk. The step frame shows in the first half
  of a step (the same half as the bob); the standing figure in the second half. Glide and bob are unchanged.
- Fire pose: while the shooter's recoil lasts (110 ms) the weapon is drawn 1 px longer with a yellow tip.
- Click hit-testing keeps the standing figure. Reduced motion keeps the frames (the glide already plays there).

## Not done

A drawn walk cycle; poses for stabbing and throwing.
