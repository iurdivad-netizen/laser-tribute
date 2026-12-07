// Renders the battle effects from pixelfx (https://github.com/patch-gg/pixelfx) into sprite sheets and writes
// src/art/firefx.generated.ts. Run: node scripts/bake-fire-fx.mjs <path to a pixelfx checkout>
// The muzzle flash is baked facing five headings (east, south-east, south, north-east, north) and everything else facing
// east only, so sparks still fall to the floor; the game mirrors shots to the west. Sheets are also written to
// art-src/fx so they can be looked at.
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { encodePng } from './art-lib.mjs';

/** How far above its tile's centre a soldier's chest is (AIM_RAISE in src/render/effects.ts): the effects' floor. */
const RAISE = 8;
const FPS = 30;

/**
 * id: the pixelfx effect and its options; `from` and `keep` are where the game's part of it starts and how long it is
 * (seconds), so an effect never holds the turn up long; `raise` is how far above the floor its point is (the chest for
 * shots, the floor for blasts); a `loop` bakes the whole seamless loop at `fps` instead. `local` names an effect written
 * for this game in scripts/pixelfx/ instead of one of pixelfx's own (`fx`).
 */
export const FIRE_FX = {
  muzzle: { fx: 'projectiles/muzzle-pistol', opts: { height: RAISE }, keep: 0.3, turns: true },
  hit: { fx: 'impacts/hit-spark', opts: { height: RAISE }, keep: 0.3 },
  miss: { fx: 'impacts/bullet-impact', opts: { height: RAISE }, keep: 0.3 },
  crit: { fx: 'impacts/crit-hit', opts: { height: RAISE }, keep: 0.3 },
  // the grenade rolls to a stop before it blows, so `centre` puts the point on the flash instead of the effect's origin
  frag: { fx: 'explosions/grenade', opts: {}, from: 1.62, keep: 0.6, raise: 0, fps: 15, centre: true },
  incendiary: { fx: 'explosions/small-explosion', opts: { size: 0.8 }, keep: 0.6, raise: 0, fps: 15 },
  flashbang: {
    fx: 'impacts/crit-hit', keep: 0.35, raise: 4, fps: 15,
    opts: { height: 4, palette: ['#2e2a22', '#5c5646', '#8e8770', '#c9c2a8', '#e8e2cc', '#f6f2e4', '#fffdf4', '#ffffff'] },
  },
  smokepop: { fx: 'explosions/smoke-bomb', opts: {}, from: 0.95, keep: 0.7, raise: 0, fps: 15, centre: true },
  // the blade driven into the next tile: thrust has no height option, its hand is fixed at `hand` from its origin, so the
  // sheet is anchored there and the game puts that on the stabber's chest; `reach` is about a tile
  stab: { fx: 'melee/thrust', opts: { reach: 18 }, keep: 0.3, turns: true, hand: [9, -20] },
  // the dust a boot kicks up on a walking step; pixelfx has no footstep, so this one is ours (scripts/pixelfx)
  footstep: { local: 'footstep-dust', opts: {}, keep: 0.4, raise: 0, fps: 30 },
  // a thrown grenade in flight, tumbling; ours too, as pixelfx's own grenade is far larger than a soldier's hand
  lob: { local: 'grenade-spin', loop: true, fps: 12, raise: 0, opts: {} },
  // the campfire at half size with its logs in ember colours, so a burning tile shows flames on embers, not a campfire
  burning: {
    fx: 'fire/campfire', loop: true, fps: 8, raise: 0,
    half: true,
    opts: { height: 12, light: 0.35, wood: ['#0e080a', '#1a0d0b', '#2a120d', '#3d1810', '#5a2414', '#7a3018'] },
  },
};
export const HEADINGS = { e: 0, se: Math.PI / 4, s: Math.PI / 2, ne: -Math.PI / 4, n: -Math.PI / 2 };
const EAST = { e: 0 };

/** Loads an effect: one of pixelfx's own, or one of ours from scripts/pixelfx, whose 'pixelfx-core' import is pointed at the checkout. */
async function loadEffect(pixelfx, def) {
  const coreUrl = pathToFileURL(join(pixelfx, 'src/core/index.js')).href;
  if (!def.local) return import(pathToFileURL(join(pixelfx, `src/fx/${def.fx}.js`)).href);
  const text = readFileSync(`scripts/pixelfx/${def.local}.js`, 'utf8').replace(/'pixelfx-core'/g, `'${coreUrl}'`);
  const file = join(tmpdir(), `${def.local}-${process.pid}.mjs`);
  writeFileSync(file, text);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    unlinkSync(file); // the module is loaded by now
  }
}

async function bake(pixelfx) {
  const core = await import(pathToFileURL(join(pixelfx, 'src/core/index.js')).href);
  const out = {};
  mkdirSync('art-src/fx', { recursive: true });
  for (const [id, def] of Object.entries(FIRE_FX)) {
    const mod = await loadEffect(pixelfx, def);
    for (const [heading, angle] of Object.entries(def.turns ? HEADINGS : EAST)) {
      let S = 360;
      const ox = S / 2;
      const oy = Math.round(S * 0.65);
      // the point the effect happens at (the muzzle, the hit, the blast): `raise` above the floor, turned with it
      const raise = def.raise ?? RAISE;
      // an effect with a fixed hand (`hand`, from its origin) is anchored on the hand instead, turned with it
      const [hx, hy] = def.hand ?? [0, -raise];
      let ax = Math.round(ox + hx * Math.cos(angle) - hy * Math.sin(angle));
      let ay = Math.round(oy + hx * Math.sin(angle) + hy * Math.cos(angle));
      const frame = core.createFrame(S, S);
      const fx = core.createFx(mod, { ...def.opts, x: ox, y: oy, angle });
      const fps = def.fps ?? FPS;
      for (let t = 0; t < (def.from ?? 0) - 1e-6; t += 1 / fps) fx.update(1 / fps);
      const n = Math.round((def.loop ? fx.meta.duration : def.keep) * fps);
      const frames = [];
      for (let i = 0; i < n; i++) {
        core.clearFrame(frame);
        fx.draw(frame, 'back');
        fx.draw(frame, 'front');
        const rgba = new Uint8ClampedArray(S * S * 4);
        core.composite(frame, rgba, null);
        frames.push(rgba);
        fx.update(1 / fps);
      }
      // half size for an effect drawn per tile: each 2x2 block keeps its brightest, most solid pixel, so it stays crisp
      if (def.half) {
        const H2 = S / 2;
        frames.forEach((f, k) => {
          const g = new Uint8ClampedArray(H2 * H2 * 4);
          for (let y = 0; y < H2; y++) for (let x = 0; x < H2; x++) {
            let best = -1, at = 0;
            for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
              const o = ((y * 2 + dy) * S + x * 2 + dx) * 4;
              const score = f[o + 3] * 4 + f[o] + f[o + 1] + f[o + 2];
              if (score > best) { best = score; at = o; }
            }
            for (let c = 0; c < 4; c++) g[(y * H2 + x) * 4 + c] = f[at + c];
          }
          frames[k] = g;
        });
        S = H2;
        ax = Math.round(ax / 2);
        ay = Math.round(ay / 2);
      }
      // crop every frame to the box that holds anything in any frame
      let x0 = S, y0 = S, x1 = -1, y1 = -1;
      for (const f of frames) {
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          if (f[(y * S + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        }
      }
      // a blast that happens away from the effect's origin: its point is the middle of the brightest pixels of the first frame
      let cx = ax;
      if (def.centre) {
        let sum = 0, cnt = 0;
        const f = frames[0];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const o = (y * S + x) * 4;
          if (f[o + 3] === 255 && f[o] + f[o + 1] + f[o + 2] > 700) { sum += x; cnt++; }
        }
        if (cnt) cx = Math.round(sum / cnt);
        else console.warn(`${id}: no bright pixels in its first frame, so its point stays at the effect's origin`);
      }
      const w = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const sheet = Buffer.alloc(w * n * h * 4);
      frames.forEach((f, i) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const s = ((y + y0) * S + x + x0) * 4;
          const d = (y * w * n + i * w + x) * 4;
          for (let k = 0; k < 4; k++) sheet[d + k] = f[s + k];
        }
      });
      // coarser colour steps (5 bits a channel) and 16 alpha levels: the same look at pixel size, a far smaller PNG
      for (let i = 0; i < sheet.length; i += 4) {
        if (sheet[i + 3] < 8) { sheet.fill(0, i, i + 4); continue; }
        for (let k = 0; k < 3; k++) sheet[i + k] = Math.min(255, Math.round(sheet[i + k] / 8) * 8);
        sheet[i + 3] = Math.min(255, Math.round(sheet[i + 3] / 17) * 17);
      }
      const png = encodePng({ w: w * n, h, rgba: sheet });
      writeFileSync(`art-src/fx/${id}_${heading}.png`, png);
      out[`${id}_${heading}`] = { w, h, frames: n, ms: Math.round(1000 / fps), ax: cx - x0, ay: ay - y0, uri: `data:image/png;base64,${png.toString('base64')}` };
    }
  }
  return out;
}

function render(sheets) {
  const lines = Object.entries(sheets).map(
    ([key, s]) => `  ${key}: { w: ${s.w}, h: ${s.h}, frames: ${s.frames}, ms: ${s.ms}, ax: ${s.ax}, ay: ${s.ay}, uri: '${s.uri}' },`,
  );
  return [
    '// Generated by scripts/bake-fire-fx.mjs from pixelfx. Do not edit by hand.',
    '',
    "import type { FireFxSheet, FireFxKey } from '../render/firefx';",
    '',
    'export const FIRE_FX_DATA: Record<FireFxKey, FireFxSheet> = {',
    ...lines,
    '};',
    '',
  ].join('\n');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = process.argv[2];
  if (!dir) throw new Error('usage: node scripts/bake-fire-fx.mjs <path to a pixelfx checkout>');
  const sheets = await bake(dir);
  writeFileSync('src/art/firefx.generated.ts', render(sheets));
  console.log(`wrote src/art/firefx.generated.ts: ${Object.keys(sheets).length} sheets`);
}
