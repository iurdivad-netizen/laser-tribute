# Firing effects (pixelfx)

The muzzle flash and what a shot does where it lands are rendered from [pixelfx](https://github.com/patch-gg/pixelfx)
(MIT, Patch and Hugo Duprez) by `scripts/bake-fire-fx.mjs`, which writes these sheets and `src/art/firefx.generated.ts`.
The game draws them in `src/render/firefx.ts` and `src/render/effects.ts` (2026-12-05).

| Sheet | pixelfx effect | Plays | When |
|---|---|---|---|
| `muzzle_e`, `_se`, `_s`, `_ne`, `_n` | `projectiles/muzzle-pistol` | 0.3 s | every shot, at the shooter, turned to the nearest heading |
| `hit_e` | `impacts/hit-spark` | 0.3 s | a hit, on the target |
| `miss_e` | `impacts/bullet-impact` | 0.3 s | a miss, where the shot lands |
| `crit_e` | `impacts/crit-hit` | 0.3 s | a critical hit, on the target, instead of the hit spark |

Each effect is drawn with its floor 8 px under the point it happens at (the chest height shots fly at), at 30 frames
a second, and cut short so a shot never holds up the turn; the game fades the last third. Only the muzzle flash is
turned with the shot; the hits face east so their sparks fall to the floor, and the game mirrors every sheet for shots
to the west. The other battle effects (stab, grenades, fire, smoke) are still the code-made sprites in
`src/art/sprites.ts`.

## Remaking them

```powershell
node scripts/bake-fire-fx.mjs <path to a pixelfx checkout>
```

Effects, options and play lengths are `FIRE_FX` in the script. `tests/firefx.test.ts` checks the sheet list, that each
effect stays at 0.3 s or less (an impact starts when the streak lands, about 0.1 s in), and the total size.
