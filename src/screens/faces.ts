import { bandage, BANDAGES, bandageSmall, mixFace, shrinkFace, type Pixels } from '../art/facemix';
import { COMMANDER } from '../core/world/commander';
import { hireFace, originalPick } from '../art/facepick';
import { BROADCAST_FRAMES, BROADCAST_MS, broadcast } from '../art/broadcast';
import { COMMANDER_FACE, HIRES, PORTRAITS } from '../art/portraits';

type Make = (p: Pixels) => CanvasImageSource | null;

/** Turns pixels into a canvas; without a DOM (node tests) there is nothing to make. */
const canvasMake: Make = (p) => {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const data = ctx.createImageData(p.w, p.h);
  data.data.set(p.rgba);
  ctx.putImageData(data, 0, 0);
  return canvas;
};

/** Which bandages this soldier wears: fixed by the name, so it is the same on every screen. */
const dressing = (name: string): number => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % BANDAGES;

const made = new WeakMap<Make, Map<string, CanvasImageSource | null>>();

/** A soldier's face, chosen by the name and kept (so it is made once). A hurt one wears bandages. Without a DOM (node tests) there is none: `null`. */
export function faceImage(name: string, small: boolean, make: Make = canvasMake, hurt = false): CanvasImageSource | null {
  if (name === COMMANDER) return null; // only ever seen on the broadcast: see commanderImage
  if (make === canvasMake && typeof document === 'undefined') return null; // no canvas: no face, even one made earlier
  let cache = made.get(make);
  if (!cache) made.set(make, (cache = new Map()));
  const key = `${small ? 16 : 64}:${hurt ? '+' : ''}${name}`;
  if (!cache.has(key)) {
    const own = originalPick(name);
    const whole = own ? mixFace(PORTRAITS, own) : HIRES[hireFace(name, HIRES.length)];
    const face = small ? shrinkFace(whole) : whole;
    const dress = small ? bandageSmall : bandage;
    cache.set(key, make(hurt ? dress(face, dressing(name)) : face));
  }
  return cache.get(key) ?? null;
}

const signal: (CanvasImageSource | null)[] = [];

/** The enemy commander on the broadcast as it looks at `now`; each picture of the loop is made once. Without a DOM: `null`. */
export function commanderImage(now: number): CanvasImageSource | null {
  const frame = Math.floor(now / BROADCAST_MS) % BROADCAST_FRAMES;
  return (signal[frame] ??= canvasMake(broadcast(COMMANDER_FACE, frame)));
}
