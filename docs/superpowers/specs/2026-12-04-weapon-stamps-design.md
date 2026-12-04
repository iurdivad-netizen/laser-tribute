# Weapon stamps on soldier figures

## Why
Every weapon is the same straight line of grey pixels; only its length differs. Rui wants each weapon (pistol, smg,
shotgun, rifle, sniper) to read as that weapon, held in the hands, in every view.

## Goals
- A hand-drawn pixel stamp per weapon per view (n, ne, e, se, s); west facings stay mirrors.
- Silhouettes tell the weapons apart at game size: pistol short block, smg box with a hanging magazine, shotgun thick
  barrel with a pump, rifle stock plus barrel, sniper long barrel with a scope.
- Walk steps and fire pose keep working: the stamp is painted after the legs move; firing turns the muzzle yellow and
  adds one pixel beyond it (in place when that pixel would leave the figure).

## Non-goals
New figures, enemy-specific weapons, animated recoil, any generated art.

## Anti-goals
A weapon pixel outside the 16x32 figure; weapons that differ only in length again.

## Approaches
1. **Hand-drawn stamps in code (picked by Rui).** Free, exact at the real size, tuned by eye in the dev gallery.
2. PixelLab item art shrunk to ~10x3: 5 generations a day, shrinking turns it to mush, still needs redrawing.
3. Gemini images: ~15 a day, Rui downloads them, same shrinking problem.

## Design
- `WEAPON_STAMPS` in `src/art/figure.ts`: per weapon and view a few rows of characters plus the grip cell that sits on
  the hand (`WEAPON_AT[view].x/y`). Characters: `.` none, `m` light metal (`METAL`), `d` dark gun-metal, `s` stock or
  grip, `*` muzzle (`TIP`). Exactly one `*` per stamp.
- `armedFigure` paints the stamp instead of the line; a stamp pixel outside the figure throws when the figure is built.
- Fire pose: muzzle becomes `FIRE_TIP`, plus one `FIRE_TIP` pixel one step further along the view's direction when it fits.
- `WEAPON_LENGTH` and the line/thick/scope code go.

## Tests
All five weapons in every view and side: one muzzle, pointing the view's way; colours from the weapon palette only;
inside the figure; the five weapons give five different pixel sets per view; rifle bigger than pistol; walk and fire
tests extended to every weapon.

## Left to the builder
Exact pixels of each stamp, tuned by eye in the dev gallery.
