// The enemy commander's portrait: a hacked broadcast that never holds still.
import { set, type Pixels } from './facemix';

/** The pictures in the loop, and how long each one stands. */
export const BROADCAST_FRAMES = 24;
export const BROADCAST_MS = 90;
/** The moment in the loop with the clearest picture, for players who want no motion. */
export const BROADCAST_STILL = 14 * BROADCAST_MS;
/** The frames where the signal all but breaks up. */
const LOST = [9, 10, 19];
/** The screen's glow: how much of each colour a lit spot gives. */
const TINT = [0.62, 1.05, 0.98];
/** How far red and blue slip to either side of green. */
const SLIP = 2;

/** A repeatable number from 0 to 1 for a frame, row and column. */
function noise(frame: number, y: number, x = 0): number {
  let h = Math.imul(frame + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(x + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One picture of the loop: the face in one glow, with torn rows, slipped colours, dark lines, a rolling bar and static. */
export function broadcast(face: Pixels, frame: number): Pixels {
  const { w, h } = face;
  const out: Pixels = { w, h, rgba: new Uint8ClampedArray(face.rgba) };
  const lost = LOST.includes(frame);
  const light = (x: number, y: number): number => {
    const i = (y * w + ((x % w) + w) % w) * 4;
    return face.rgba[i] * 0.3 + face.rgba[i + 1] * 0.59 + face.rgba[i + 2] * 0.11;
  };
  const bar = (frame / BROADCAST_FRAMES) * (h + 12) - 6;
  for (let y = 0; y < h; y++) {
    // rows tear in bands a few high; most bands stay put, so the face can still be read
    const band = Math.floor(y / 5);
    const torn = noise(frame, band, 7) < (lost ? 0.8 : 0.16);
    const shift = torn ? Math.round((noise(frame, band, 8) - 0.5) * (lost ? 40 : 18)) : Math.round(Math.sin(y / 9 + (frame / BROADCAST_FRAMES) * 4 * Math.PI) * 0.8);
    const line = (y % 2 ? 0.62 : 1.12) * (Math.abs(y - bar) < 4 ? 1.45 : 1);
    for (let x = 0; x < w; x++) {
      const static_ = noise(frame, y, x + 20) < (lost ? 0.3 : 0.06) ? noise(frame, y, x + 100) * 200 : 0;
      set(out, x, y, [-SLIP, 0, SLIP].map((slip, c) => (light(x - shift + slip, y) * TINT[c] + 10 + static_) * line));
    }
  }
  return out;
}
