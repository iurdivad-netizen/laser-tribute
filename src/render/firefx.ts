import { FIRE_FX_DATA, FIRE_FX_MS_PER_FRAME } from '../art/firefx.generated';
import { createArt } from '../art/planetimages';
import type { Pos } from '../core/types';

/** The firing effects rendered from pixelfx (scripts/bake-fire-fx.mjs): the muzzle flash, a hit, a miss and a crit. */
export type FireFx = 'muzzle' | 'hit' | 'miss' | 'crit';
/** Which way a baked sheet faces; west-facing shots draw an east-facing sheet mirrored. */
export type FireFxHeading = 'e' | 'se' | 's' | 'ne' | 'n';
export type FireFxKey = 'muzzle_e' | 'muzzle_se' | 'muzzle_s' | 'muzzle_ne' | 'muzzle_n' | 'hit_e' | 'miss_e' | 'crit_e';

/** One sheet: `frames` frames of `w` x `h` side by side; (ax, ay) is where the effect happens inside a frame. */
export interface FireFxSheet { w: number; h: number; frames: number; ax: number; ay: number; uri: string }

/** How long an effect plays, in ms. */
export const fireFxDuration = (key: FireFxKey): number => FIRE_FX_DATA[key].frames * FIRE_FX_MS_PER_FRAME;

/**
 * The sheet for an effect along a shot from `from` to `to` (pixels), and whether to mirror it. Only the muzzle flash
 * turns with the shot; the hits face east or west, so their sparks still fall to the floor.
 */
export function fireFxKey(fx: FireFx, from: Pos, to: Pos): { key: FireFxKey; flip: boolean } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const flip = dx < 0;
  if (fx !== 'muzzle') return { key: `${fx}_e`, flip };
  const deg = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI; // -90 (up) to 90 (down), facing east
  const heading: FireFxHeading = deg > 67.5 ? 's' : deg > 22.5 ? 'se' : deg >= -22.5 ? 'e' : deg >= -67.5 ? 'ne' : 'n';
  return { key: `muzzle_${heading}`, flip };
}

/** The sheet images, decoding from when the game loads so the first shot already has them; null in node tests. */
const art = createArt<FireFxKey>(
  Object.fromEntries(Object.entries(FIRE_FX_DATA).map(([k, s]) => [k, s.uri])) as Record<FireFxKey, string>,
  () => undefined, // the effects keep the battle redrawing while they play
);
const sheetImage = (key: FireFxKey) => art.image(key);

/** Draws frame `frame` of an effect with its point at (x, y), mirrored if `flip`. Draws nothing until the sheet has decoded. */
export function drawFireFx(ctx: CanvasRenderingContext2D, key: FireFxKey, frame: number, x: number, y: number, flip: boolean, alpha: number): void {
  const img = sheetImage(key);
  if (!img) return;
  const s = FIRE_FX_DATA[key];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, frame * s.w, 0, s.w, s.h, -s.ax, -s.ay, s.w, s.h);
  ctx.restore();
}

export { FIRE_FX_DATA };
